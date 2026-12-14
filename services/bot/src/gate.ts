// The ME ID Gate (BOT-01, BOT-02). A join request becomes a challenge; the person proves a wallet by
// ME Pass micro-transfer (in chat) or MetaMask or Keplr (the bot's /v page); the attesters check the
// ME ID; the seat is written under UNIQUE (chat_id, did_hash); the request is approved or declined.
import type { Api } from "grammy";
import { toMe1, type AttestResult } from "@shipyard-me/sdk";
import { attest, attestClient, didHash, meId, reason, attestRequest, type Outcome } from "./chain.ts";
import { REQUEST_SECONDS, now, type Env } from "./env.ts";

export interface Group {
  chat_id: number;
  title: string;
  gate_on: number;
  min_level: number;
  allowed: number;
  last_announce: number;
}

export interface Challenge {
  id: string;
  tg_user: number;
  chat_id: number | null;
  method: "pass" | "web";
  address: string | null;
  nonce: string;
  issued_at: number;
  expires_at: number;
  status: "open" | "address" | "transfer" | "done" | "failed" | "expired";
}

const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
const random = (n: number) => hex(crypto.getRandomValues(new Uint8Array(n)));

/** Refusals that cannot change by trying again with the same wallet: the request is declined at once. */
const FINAL = new Set(["NO_ME_ID", "INACTIVE", "LEVEL_TOO_LOW", "NOT_LINKED"]);

export async function group(env: Env, chatId: number): Promise<Group | null> {
  return env.DB.prepare("SELECT * FROM groups WHERE chat_id = ?").bind(chatId).first<Group>();
}

/** Remembers a group and its current title (the name `shipyard announce --group` matches). */
export async function saveGroup(env: Env, chatId: number, title: string): Promise<void> {
  await env.DB.prepare("INSERT INTO groups (chat_id, title) VALUES (?, ?) ON CONFLICT (chat_id) DO UPDATE SET title = excluded.title").bind(chatId, title).run();
}

export async function challenge(env: Env, id: string): Promise<Challenge | null> {
  return env.DB.prepare("SELECT * FROM challenges WHERE id = ?").bind(id).first<Challenge>();
}

export async function setChallenge(env: Env, id: string, fields: Partial<Pick<Challenge, "method" | "address" | "status">>): Promise<void> {
  const keys = Object.keys(fields) as (keyof typeof fields)[];
  if (!keys.length) return;
  await env.DB.prepare(`UPDATE challenges SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`).bind(...keys.map((k) => fields[k]), id).run();
}

/** Sends a private message, and never throws: the person may have blocked the bot. */
export async function tell(api: Api, chatId: number, text: string, other: Parameters<Api["sendMessage"]>[2] = {}): Promise<boolean> {
  try {
    await api.sendMessage(chatId, text, { link_preview_options: { is_disabled: true }, ...other });
    return true;
  } catch (e) {
    console.log(JSON.stringify({ event: "tell_failed", chat: chatId, message: (e as Error).message.slice(0, 160) }));
    return false;
  }
}

/** A join request reached a gated group. Admits a returning person at once, otherwise asks for a proof. */
export async function onJoinRequest(env: Env, api: Api, origin: string, req: { chatId: number; title: string; userId: number; userChatId: number }): Promise<void> {
  await saveGroup(env, req.chatId, req.title);
  const g = await group(env, req.chatId);
  if (!g?.gate_on) return; // the gate is off: admins approve by hand
  const t = now();
  await env.DB.prepare("INSERT OR REPLACE INTO requests (chat_id, tg_user, user_chat_id, requested_at) VALUES (?, ?, ?, ?)").bind(req.chatId, req.userId, req.userChatId, t).run();

  // Proved before (in another group, or earlier here): re-read the ME ID live and use that.
  const w = await env.DB.prepare("SELECT * FROM wallets WHERE tg_user = ?").bind(req.userId).first<{ address: string; did_hash: string; level: number }>();
  if (w) {
    try {
      const id = await meId(w.address);
      if (id.status === "active" && id.level >= g.min_level && didHash(id.did) === w.did_hash) {
        await seat(env, api, { chatId: req.chatId, userId: req.userId, address: w.address, didHash: w.did_hash, level: id.level });
        return;
      }
    } catch {
      // ME Hub did not answer: ask for a fresh proof instead
    }
  }

  const id = random(16);
  await env.DB.prepare("INSERT INTO challenges (id, tg_user, chat_id, method, address, nonce, issued_at, expires_at, status) VALUES (?, ?, ?, 'web', NULL, ?, ?, ?, 'open')")
    .bind(id, req.userId, req.chatId, "0x" + random(32), t - 5, t + REQUEST_SECONDS)
    .run();
  await tell(
    api,
    req.userChatId,
    [
      `To join ${req.title}, show that a real person holds your wallet: an active ME ID at level ${g.min_level} or higher.`,
      "",
      "ME Pass: send a tiny transfer (under 0.001 MEC plus the fee), right here in chat.",
      "MetaMask or Keplr: sign one message on a web page. Free, no transaction.",
      "",
      "You have 10 minutes. Nothing about your ME ID is shown to the group.",
    ].join("\n"),
    {
      reply_markup: {
        inline_keyboard: [[{ text: "Use ME Pass", callback_data: `pass:${id}` }], [{ text: "Use MetaMask or Keplr", url: `${origin}/v/${id}` }]],
      },
    },
  );
}

/**
 * Writes the seat and approves the request. A second Telegram account with the same ME ID hits
 * UNIQUE (chat_id, did_hash) and is declined (BOT-02).
 */
export async function seat(env: Env, api: Api, s: { chatId: number; userId: number; address: string; didHash: string; level: number }): Promise<"seated" | "taken"> {
  const g = await group(env, s.chatId);
  const t = now();
  try {
    await env.DB.prepare(
      "INSERT INTO seats (chat_id, tg_user, address, did_hash, level, verified_at, checked_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (chat_id, tg_user) DO UPDATE SET address = excluded.address, did_hash = excluded.did_hash, level = excluded.level, verified_at = excluded.verified_at, checked_at = excluded.checked_at",
    )
      .bind(s.chatId, s.userId, s.address, s.didHash, s.level, t, t)
      .run();
  } catch (e) {
    if (!/unique/i.test((e as Error).message)) throw e;
    await decline(env, api, s.chatId, s.userId, `This ME ID already holds a seat in ${g?.title ?? "this group"}, under another Telegram account. One ME ID, one seat.`);
    return "taken";
  }
  const r = await env.DB.prepare("SELECT user_chat_id FROM requests WHERE chat_id = ? AND tg_user = ?").bind(s.chatId, s.userId).first<{ user_chat_id: number }>();
  await env.DB.prepare("DELETE FROM requests WHERE chat_id = ? AND tg_user = ?").bind(s.chatId, s.userId).run();
  try {
    await api.approveChatJoinRequest(s.chatId, s.userId);
  } catch (e) {
    const m = (e as Error).message;
    // already a member, or the request was withdrawn: the seat still stands
    if (!/USER_ALREADY_PARTICIPANT|HIDE_REQUESTER_MISSING/i.test(m)) throw e;
  }
  await tell(api, r?.user_chat_id ?? s.userId, `Verified: ME ID level ${s.level}. Welcome to ${g?.title ?? "the group"}.`);
  return "seated";
}

/** Declines a pending request and says why. */
export async function decline(env: Env, api: Api, chatId: number, userId: number, why: string): Promise<void> {
  const r = await env.DB.prepare("SELECT user_chat_id FROM requests WHERE chat_id = ? AND tg_user = ?").bind(chatId, userId).first<{ user_chat_id: number }>();
  await env.DB.prepare("DELETE FROM requests WHERE chat_id = ? AND tg_user = ?").bind(chatId, userId).run();
  await env.DB.prepare("UPDATE challenges SET status = 'failed' WHERE chat_id = ? AND tg_user = ? AND status IN ('open', 'address', 'transfer')").bind(chatId, userId).run();
  try {
    await api.declineChatJoinRequest(chatId, userId);
  } catch {
    // already handled by an admin, or withdrawn
  }
  await tell(api, r?.user_chat_id ?? userId, `Join request declined. ${why}`);
}

/** Runs a proof through the attesters and acts on the answer. Returns the outcome for the caller to show. */
export async function prove(env: Env, api: Api, ch: Challenge, address: string, main: string | null, proof: Parameters<typeof attestRequest>[5]): Promise<Outcome> {
  const g = ch.chat_id ? await group(env, ch.chat_id) : null;
  const level = g?.min_level ?? 1;
  const out = await attest(attestClient(env.SIGNERS), attestRequest(address, main, level, ch.nonce, ch.issued_at, proof));
  if (out.ok) {
    await finish(env, api, ch, out.result, main ?? address);
  } else if (FINAL.has(out.code)) {
    await setChallenge(env, ch.id, { status: "failed" });
    if (ch.chat_id) await decline(env, api, ch.chat_id, ch.tg_user, reason(out.code, level));
  }
  return out;
}

async function finish(env: Env, api: Api, ch: Challenge, r: AttestResult, main: string): Promise<void> {
  const a = r.attestation;
  const address = toMe1(main);
  await setChallenge(env, ch.id, { status: "done" });
  await env.DB.prepare(
    "INSERT INTO wallets (tg_user, address, did_hash, level, verified_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (tg_user) DO UPDATE SET address = excluded.address, did_hash = excluded.did_hash, level = excluded.level, verified_at = excluded.verified_at",
  )
    .bind(ch.tg_user, address, a.didHash, a.kycLevel, now())
    .run();
  if (ch.chat_id) await seat(env, api, { chatId: ch.chat_id, userId: ch.tg_user, address, didHash: a.didHash, level: a.kycLevel });
}
