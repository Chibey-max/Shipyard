import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { linkFile, loginTelegram } from "../src/commands/telegram.ts";
import { run } from "../src/main.ts";
import type { Context } from "../src/context.ts";
import { ctx, fakeRunner } from "./helpers.ts";

const TOKEN = "ab".repeat(32);
const BOT = "https://bot.test";

/** The bot Worker's /cli routes, answering like services/bot does. Records every call. */
function fakeBot(opts: { linkAfter?: number; announce?: number } = {}) {
  const calls: { path: string; auth: string | null; body: any }[] = [];
  let polls = 0;
  const f = (async (input: string | URL, init: RequestInit = {}) => {
    const u = new URL(String(input));
    const auth = new Headers(init.headers).get("authorization");
    calls.push({ path: u.pathname, auth, body: init.body ? JSON.parse(String(init.body)) : null });
    if (u.pathname === "/cli/code") return Response.json({ code: "K7M2Q9XA", token: TOKEN, expiresAt: Date.now() / 1000 + 600, bot: "shipyard_me_bot" });
    if (auth !== `Bearer ${TOKEN}`) return Response.json({ error: { code: "NOT_LINKED", message: "not linked" } }, { status: 401 });
    if (u.pathname === "/cli/me") return ++polls > (opts.linkAfter ?? 0) ? Response.json({ linked: true }) : Response.json({ error: { code: "NOT_LINKED" } }, { status: 401 });
    if (u.pathname === "/cli/announce" && opts.announce) return Response.json({ error: { code: "RATE_LIMITED", message: "One announcement a minute per group. Try again in 40s." } }, { status: opts.announce });
    if (u.pathname === "/cli/announce") return Response.json({ ok: true, group: "ME Builders" });
    return Response.json({ ok: true });
  }) as typeof fetch;
  return { f, calls };
}

function linkedCtx(f: typeof fetch): Context {
  return ctx({ fetch: f, env: { SHIPYARD_BOT_URL: BOT } });
}

describe("shipyard login --telegram (BOT-05, CLI-07)", () => {
  it("shows the code, waits for /link and saves the token where only the user can read it", async () => {
    const { f, calls } = fakeBot({ linkAfter: 2 });
    const lines: string[] = [];
    const c = ctx({ fetch: f, env: { SHIPYARD_BOT_URL: BOT }, log: (l) => lines.push(l) });
    const out = await loginTelegram(c, { pollMs: 0 });
    expect(lines.join("\n")).toMatch(/\/link K7M2Q9XA/);
    expect(lines.join("\n")).toMatch(/@shipyard_me_bot/);
    expect(calls.filter((x) => x.path === "/cli/me")).toHaveLength(3);
    const file = linkFile(c.env);
    expect(JSON.parse(readFileSync(file, "utf8"))).toMatchObject({ token: TOKEN, botUrl: BOT });
    // Windows has no POSIX file modes; there the file is private to the user profile instead
    if (process.platform !== "win32") expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(out.text).toMatch(/^Linked to Telegram \(@shipyard_me_bot\)/);
    // the token never goes into config.json
    expect(existsSync(c.env.SHIPYARD_CONFIG!) ? readFileSync(c.env.SHIPYARD_CONFIG!, "utf8") : "").not.toContain(TOKEN);
  });

  it("needs --telegram", async () => {
    const r = await run(["login"], ctx());
    expect(r.code).toBe(1);
    expect(r.stdout).toMatch(/needs --telegram/);
  });
});

describe("notify, announce and reports (SIG-01, SIG-02)", () => {
  async function linked(opts?: Parameters<typeof fakeBot>[0]) {
    const bot = fakeBot(opts);
    const c = linkedCtx(bot.f);
    await loginTelegram(c, { pollMs: 0 });
    bot.calls.length = 0;
    return { c, calls: bot.calls };
  }

  it("refuses to notify before login", async () => {
    const r = await run(["notify", "hi"], ctx());
    expect(r.code).toBe(1);
    expect(r.stdout).toMatch(/not linked to Telegram/);
  });

  it("sends notify text with the token", async () => {
    const { c, calls } = await linked();
    const r = await run(["notify", "build", "done"], c);
    expect(r.stdout).toBe("Sent to your Telegram.");
    expect(calls).toEqual([{ path: "/cli/notify", auth: `Bearer ${TOKEN}`, body: { text: "build done" } }]);
  });

  it("announces to a named group, and shows the bot's refusal", async () => {
    const ok = await linked();
    expect((await run(["announce", "--group", "ME Builders", "v1 is live"], ok.c)).stdout).toBe("Posted to ME Builders.");
    expect(ok.calls[0]!.body).toEqual({ group: "ME Builders", text: "v1 is live" });
    const limited = await linked({ announce: 429 });
    const r = await run(["announce", "--group", "ME Builders", "v2"], limited.c);
    expect(r.code).toBe(1);
    expect(r.stdout).toMatch(/One announcement a minute/);
  });

  it("reports a failed test run to the linked chat, and the command still fails", async () => {
    const { c, calls } = await linked();
    writeFileSync(join(c.cwd, "foundry.toml"), "[profile.default]\n");
    const r = await run(["test"], { ...c, run: fakeRunner({ "forge test": 1 }).run });
    expect(r.code).toBe(1);
    const report = calls.find((x) => x.path === "/cli/report")!;
    expect(report.body.kind).toBe("test");
    expect(report.body.text).toMatch(/^shipyard test: FAILED \(testnet\)\nTests failed\./);
  });

  it("skips reports when not linked or when the bot is down", async () => {
    const c = ctx();
    writeFileSync(join(c.cwd, "foundry.toml"), "[profile.default]\n");
    expect((await run(["test"], c)).code).toBe(0);
    const { c: down } = await linked();
    writeFileSync(join(down.cwd, "foundry.toml"), "[profile.default]\n");
    const r = await run(["test"], { ...down, fetch: (async () => { throw new Error("offline"); }) as typeof fetch });
    expect(r).toEqual({ code: 0, stdout: "All tests passed." });
  });
});
