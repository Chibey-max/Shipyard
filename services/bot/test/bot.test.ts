import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Api } from "grammy";
import { cron } from "../src/cron.ts";
import type { Env } from "../src/env.ts";
import { seat } from "../src/gate.ts";
import { GROUP, ORIGIN, SECRET, call, command, d1, dm, env, fakeTelegram, joinRequest, update } from "./helpers.ts";

const ADMIN = 10;
const ALICE = 21;
const BOB = 22;
const HASH = "0x" + "ab".repeat(32);

let tg: Awaited<ReturnType<typeof fakeTelegram>>;
let e: Env;
let api: Api;

beforeEach(async () => {
  tg = await fakeTelegram();
  tg.admins.add(ADMIN);
  e = env(d1(), tg.root);
  api = new Api(e.TELEGRAM_BOT_TOKEN, { apiRoot: tg.root });
});
afterEach(() => tg.close());

const calls = (method: string) => tg.calls.filter((c) => c.method === method);

describe("webhook", () => {
  it("refuses updates without Telegram's secret", async () => {
    const r = await call(e, "/telegram", { method: "POST", headers: { "x-telegram-bot-api-secret-token": "wrong" }, body: "{}" });
    expect(r.status).toBe(403);
    expect(tg.calls).toHaveLength(0);
  });

  it("guards /setup with the same secret, then sets the webhook and menus", async () => {
    expect((await call(e, "/setup", { method: "POST" })).status).toBe(403);
    const r = await call(e, "/setup", { method: "POST", headers: { authorization: `Bearer ${SECRET}` } });
    expect(await r.json()).toMatchObject({ ok: true, bot: "shipyard_test_bot", webhook: `${ORIGIN}/telegram` });
    expect(calls("setWebhook")[0]!.body).toMatchObject({ secret_token: SECRET, allowed_updates: expect.arrayContaining(["chat_join_request", "chat_member"]) });
  });
});

describe("admin commands (BOT-03)", () => {
  it("lets only group admins change the gate", async () => {
    await command(e, ALICE, "/gate on");
    expect(tg.sent(GROUP.id).at(-1)).toMatch(/Only group admins/);
    expect((await e.DB.prepare("SELECT gate_on FROM groups").first<{ gate_on: number }>())?.gate_on ?? 0).toBe(0);

    await command(e, ADMIN, "/gate on");
    await command(e, ADMIN, "/gate level 2");
    expect(await e.DB.prepare("SELECT gate_on, min_level, title FROM groups").first()).toEqual({ gate_on: 1, min_level: 2, title: "ME Builders" });
    await command(e, ADMIN, "/status");
    expect(tg.sent(GROUP.id).at(-1)).toMatch(/Gate: on, ME ID level 2\+/);
  });

  it("will not turn the gate on until the bot can approve members", async () => {
    tg.botRights.can_invite_users = false;
    await command(e, ADMIN, "/gate on");
    expect(tg.sent(GROUP.id).at(-1)).toMatch(/Invite users via link/);
    expect((await e.DB.prepare("SELECT gate_on FROM groups").first<{ gate_on: number }>())!.gate_on).toBe(0);
  });
});

describe("the gate (BOT-01, BOT-02)", () => {
  beforeEach(() => command(e, ADMIN, "/gate on"));

  it("messages the person with both ways to prove a wallet", async () => {
    await joinRequest(e, ALICE);
    const ch = await e.DB.prepare("SELECT * FROM challenges WHERE tg_user = ?").bind(ALICE).first<{ id: string; status: string; nonce: string }>();
    expect(ch).toMatchObject({ status: "open" });
    expect(ch!.nonce).toMatch(/^0x[0-9a-f]{64}$/);
    const msg = calls("sendMessage").find((c) => c.body.chat_id === ALICE)!;
    expect(msg.body.text).toMatch(/level 1 or higher/);
    const keys = msg.body.reply_markup.inline_keyboard.flat();
    expect(keys[0]).toEqual({ text: "Use ME Pass", callback_data: `pass:${ch!.id}` });
    expect(keys[1]).toEqual({ text: "Use MetaMask or Keplr", url: `${ORIGIN}/v/${ch!.id}` });
  });

  it("ignores join requests while the gate is off", async () => {
    await command(e, ADMIN, "/gate off");
    await joinRequest(e, ALICE);
    expect(tg.sent(ALICE)).toHaveLength(0);
  });

  it("seats one Telegram account per ME ID and declines the second", async () => {
    await joinRequest(e, ALICE);
    await joinRequest(e, BOB);
    expect(await seat(e, api, { chatId: GROUP.id, userId: ALICE, address: "me1x", didHash: HASH, level: 1 })).toBe("seated");
    expect(calls("approveChatJoinRequest").map((c) => c.body.user_id)).toEqual([ALICE]);
    expect(tg.sent(ALICE).at(-1)).toMatch(/Verified: ME ID level 1\. Welcome to ME Builders/);

    expect(await seat(e, api, { chatId: GROUP.id, userId: BOB, address: "me1x", didHash: HASH, level: 1 })).toBe("taken");
    expect(calls("declineChatJoinRequest").map((c) => c.body.user_id)).toEqual([BOB]);
    expect(tg.sent(BOB).at(-1)).toMatch(/already holds a seat.*One ME ID, one seat/);
    expect((await e.DB.prepare("SELECT COUNT(*) AS n FROM seats").first<{ n: number }>())!.n).toBe(1);
  });

  it("frees the seat when the member leaves", async () => {
    await seat(e, api, { chatId: GROUP.id, userId: ALICE, address: "me1x", didHash: HASH, level: 1 });
    const who = { id: ALICE, is_bot: false, first_name: "u" };
    await update(e, { chat_member: { chat: GROUP, from: who, date: 0, old_chat_member: { status: "member", user: who }, new_chat_member: { status: "left", user: who } } });
    expect((await e.DB.prepare("SELECT COUNT(*) AS n FROM seats").first<{ n: number }>())!.n).toBe(0);
    expect(await seat(e, api, { chatId: GROUP.id, userId: BOB, address: "me1x", didHash: HASH, level: 1 })).toBe("seated");
  });

  it("declines requests with no proof after 10 minutes", async () => {
    await joinRequest(e, ALICE);
    await joinRequest(e, BOB);
    await e.DB.prepare("UPDATE requests SET requested_at = requested_at - 601 WHERE tg_user = ?").bind(ALICE).run();
    const done = await cron(e, api);
    expect(done.declined).toBe(1);
    expect(calls("declineChatJoinRequest").map((c) => c.body.user_id)).toEqual([ALICE]);
    expect(tg.sent(ALICE).at(-1)).toMatch(/No proof arrived within 10 minutes/);
    expect((await e.DB.prepare("SELECT status FROM challenges WHERE tg_user = ?").bind(ALICE).first<{ status: string }>())!.status).toBe("failed");
  });

  it("asks for the ME Pass address from the button", async () => {
    await joinRequest(e, ALICE);
    const ch = await e.DB.prepare("SELECT id FROM challenges WHERE tg_user = ?").bind(ALICE).first<{ id: string }>();
    await update(e, { callback_query: { id: "q1", from: { id: ALICE, is_bot: false, first_name: "u" }, chat_instance: "c", data: `pass:${ch!.id}`, message: { message_id: 1, date: 0, chat: dm(ALICE) } } });
    // the prompt replaces the first message: a new message could be refused before the person starts the bot
    const edit = calls("editMessageText").at(-1)!.body;
    expect(edit.text).toMatch(/^ME Pass: send me your wallet address here/);
    expect(edit.reply_markup.inline_keyboard.flat()[0]).toEqual({ text: "Use MetaMask or Keplr instead", url: `${ORIGIN}/v/${ch!.id}` });
    expect((await e.DB.prepare("SELECT method, status FROM challenges WHERE id = ?").bind(ch!.id).first())).toEqual({ method: "pass", status: "address" });
    // someone else's tap on the same button does nothing
    await update(e, { callback_query: { id: "q2", from: { id: BOB, is_bot: false, first_name: "u" }, chat_instance: "c", data: `pass:${ch!.id}` } });
    expect(calls("answerCallbackQuery").at(-1)!.body).toMatchObject({ show_alert: true });
  });

  it("serves the MetaMask and Keplr page only while the link is live", async () => {
    await joinRequest(e, ALICE);
    const ch = await e.DB.prepare("SELECT id FROM challenges WHERE tg_user = ?").bind(ALICE).first<{ id: string }>();
    const live = await (await call(e, `/v/${ch!.id}`)).text();
    expect(live).toMatch(/Sign with MetaMask/);
    expect(live).toMatch(/ME Builders/);
    await e.DB.prepare("UPDATE challenges SET expires_at = 1").run();
    expect(await (await call(e, `/v/${ch!.id}`)).text()).toMatch(/This link has closed/);
    await e.DB.prepare("UPDATE challenges SET expires_at = 9999999999, status = 'address'").run();
    expect(await (await call(e, `/v/${ch!.id}`)).text()).toMatch(/Sign with MetaMask/); // switched from ME Pass
    await e.DB.prepare("UPDATE challenges SET expires_at = 1").run();
    const r = await call(e, `/v/${ch!.id}/proof`, { method: "POST", body: JSON.stringify({ address: "0x0000000000000000000000000000000000000001", proof: {} }) });
    expect(r.status).toBe(410);
  });
});

describe("CLI link and posts (BOT-05, CLI-07, SIG-01, SIG-02)", () => {
  async function login(user: number): Promise<string> {
    const { code, token } = (await (await call(e, "/cli/code", { method: "POST" })).json()) as { code: string; token: string };
    expect(code).toMatch(/^[2-9A-HJKMNP-Z]{8}$/);
    const auth = { authorization: `Bearer ${token}` };
    expect((await call(e, "/cli/me", { headers: auth })).status).toBe(401);
    await command(e, user, `/link ${code.toLowerCase()}`, dm(user));
    expect(tg.sent(user).at(-1)).toMatch(/^Linked\./);
    expect((await call(e, "/cli/me", { headers: auth })).status).toBe(200);
    return token;
  }

  it("pairs a code once, and refuses one older than 10 minutes", async () => {
    await login(ALICE);
    const { code } = (await (await call(e, "/cli/code", { method: "POST" })).json()) as { code: string };
    await e.DB.prepare("UPDATE link_codes SET created_at = created_at - 601").run();
    await command(e, BOB, `/link ${code}`, dm(BOB));
    expect(tg.sent(BOB).at(-1)).toMatch(/older than 10 minutes/);
  });

  it("sends notify and reports to the linked chat, and /deploy shows the latest deploy", async () => {
    const auth = { authorization: `Bearer ${await login(ALICE)}`, "content-type": "application/json" };
    expect((await call(e, "/cli/notify", { method: "POST", headers: auth, body: JSON.stringify({ text: "build done" }) })).status).toBe(200);
    expect(tg.sent(ALICE).at(-1)).toBe("build done");
    await call(e, "/cli/report", { method: "POST", headers: auth, body: JSON.stringify({ kind: "deploy", text: "Deployed Counter at 0xabc" }) });
    await command(e, ALICE, "/deploy", dm(ALICE));
    expect(tg.sent(ALICE).at(-1)).toMatch(/^Deployed Counter at 0xabc/);
    expect((await call(e, "/cli/notify", { method: "POST", headers: { authorization: `Bearer ${"0".repeat(64)}` }, body: "{}" })).status).toBe(401);
  });

  it("announces only to groups that allowed it, from their admins, once a minute", async () => {
    await command(e, BOB, "/help"); // the bot learns the group
    const post = async (user: number) => {
      const auth = { authorization: `Bearer ${await login(user)}`, "content-type": "application/json" };
      return (text: string) => call(e, "/cli/announce", { method: "POST", headers: auth, body: JSON.stringify({ group: "me builders", text }) });
    };
    await command(e, ADMIN, "/gate off"); // records the group
    const admin = await post(ADMIN);
    expect((await admin("v1")).status).toBe(403); // not allowed yet
    await command(e, ADMIN, "/allow");
    expect((await (await post(BOB))("spam")).status).toBe(403); // not an admin
    expect((await admin("Counter v1 is live")).status).toBe(200);
    expect(tg.sent(GROUP.id).at(-1)).toBe("Counter v1 is live");
    const again = await admin("v2");
    expect(again.status).toBe(429);
    expect(((await again.json()) as { retryAfter: number }).retryAfter).toBeGreaterThan(0);
  });
});

describe("chain watches (SIG-03)", () => {
  it("adds, lists and removes watches in D1", async () => {
    await command(e, ALICE, "/watch transfers 100", dm(ALICE));
    await command(e, ALICE, "/watch deploys", dm(ALICE));
    await command(e, ALICE, "/watch deploys", dm(ALICE));
    expect(tg.sent(ALICE).at(-1)).toBe("Already watching that.");
    await command(e, ALICE, "/watches", dm(ALICE));
    expect(tg.sent(ALICE).at(-1)).toMatch(/MEC transfers of at least 100 MEC\n- new contracts/);
    await command(e, ALICE, "/unwatch all", dm(ALICE));
    expect(tg.sent(ALICE).at(-1)).toBe("Stopped 2 watches.");
  });

  it("lets only admins set watches in a group", async () => {
    await command(e, ALICE, "/watch deploys");
    expect(tg.sent(GROUP.id).at(-1)).toMatch(/only admins/);
  });
});
