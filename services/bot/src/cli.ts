// What the CLI calls (CLI-07, BOT-05, SIG-01, SIG-02). `shipyard login --telegram` gets a one-time code
// and a token; the person sends /link <code> to the bot; from then on the token posts to their chat.
// Only sha256 of the token is stored.
import type { Api } from "grammy";
import { ANNOUNCE_GAP_SECONDS, LINK_CODE_SECONDS, now, type Env } from "./env.ts";
import { tell } from "./gate.ts";

const MAX_TEXT = 3500;
/** no 0/O or 1/I/L, so a code read off a terminal is typed right */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
const err = (status: number, code: string, message: string) => json({ error: { code, message } }, status);

async function body(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const b = await req.json();
    return b && typeof b === "object" ? (b as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The Telegram account behind a CLI token, or null. */
async function linked(env: Env, req: Request): Promise<number | null> {
  const m = /^Bearer\s+([0-9a-f]{64})$/i.exec(req.headers.get("authorization") ?? "");
  if (!m) return null;
  const r = await env.DB.prepare("SELECT tg_user FROM links WHERE token_hash = ?").bind(await sha256(m[1]!.toLowerCase())).first<{ tg_user: number }>();
  return r?.tg_user ?? null;
}

/** /link <code> in a private chat (BOT-05). */
export async function link(env: Env, userId: number, code: string): Promise<string> {
  const c = code.trim().toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (!c) return "Usage: /link <code>. Run shipyard login --telegram in your terminal to get a code.";
  const row = await env.DB.prepare("SELECT token_hash, created_at FROM link_codes WHERE code = ?").bind(c).first<{ token_hash: string; created_at: number }>();
  if (!row || now() - row.created_at > LINK_CODE_SECONDS) {
    if (row) await env.DB.prepare("DELETE FROM link_codes WHERE code = ?").bind(c).run();
    return "That code is unknown or older than 10 minutes. Run shipyard login --telegram again.";
  }
  await env.DB.batch([
    env.DB.prepare("INSERT OR REPLACE INTO links (tg_user, token_hash, linked_at) VALUES (?, ?, ?)").bind(userId, row.token_hash, now()),
    env.DB.prepare("DELETE FROM link_codes WHERE code = ?").bind(c),
  ]);
  return "Linked. shipyard notify, announce and the automatic deploy, test and attest reports now come to this chat. /unlink stops them.";
}

export async function unlink(env: Env, userId: number): Promise<boolean> {
  return (await env.DB.prepare("DELETE FROM links WHERE tg_user = ?").bind(userId).run()).meta.changes > 0;
}

/** The latest deploy report of the person's linked CLI, for /deploy (BOT-04). */
export async function latestDeploy(env: Env, userId: number): Promise<string | null> {
  const r = await env.DB.prepare("SELECT text, at FROM reports WHERE tg_user = ? AND kind = 'deploy' ORDER BY at DESC LIMIT 1").bind(userId).first<{ text: string; at: number }>();
  return r ? `${r.text}\n\n(reported ${new Date(r.at * 1000).toISOString().replace("T", " ").slice(0, 16)} UTC)` : null;
}

export async function cliRoute(env: Env, api: Api, req: Request, path: string): Promise<Response> {
  if (path === "/cli/code" && req.method === "POST") {
    const bytes = crypto.getRandomValues(new Uint8Array(40));
    const code = [...bytes.slice(0, 8)].map((b) => ALPHABET[b % ALPHABET.length]).join("");
    const token = [...bytes.slice(8)].map((b) => b.toString(16).padStart(2, "0")).join("");
    const t = now();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM link_codes WHERE created_at < ?").bind(t - LINK_CODE_SECONDS),
      env.DB.prepare("INSERT INTO link_codes (code, token_hash, created_at) VALUES (?, ?, ?)").bind(code, await sha256(token), t),
    ]);
    const me = await env.DB.prepare("SELECT v FROM state WHERE k = 'username'").first<{ v: string }>();
    return json({ code, token, expiresAt: t + LINK_CODE_SECONDS, bot: me?.v ?? null });
  }

  const user = await linked(env, req);
  if (path === "/cli/me" && req.method === "GET") return user ? json({ linked: true }) : err(401, "NOT_LINKED", "not linked yet");
  if (!user) return err(401, "NOT_LINKED", "This token is not linked. Run shipyard login --telegram.");
  const b = req.method === "POST" ? await body(req) : null;
  const text = typeof b?.text === "string" ? b.text.trim().slice(0, MAX_TEXT) : "";

  if (path === "/cli/notify" && req.method === "POST") {
    if (!text) return err(400, "BAD_REQUEST", "text is required");
    return (await tell(api, user, text)) ? json({ ok: true }) : err(502, "TELEGRAM", "Telegram refused the message. Did you block the bot?");
  }

  if (path === "/cli/report" && req.method === "POST") {
    const kind = String(b?.kind ?? "");
    if (!["deploy", "test", "attest"].includes(kind) || !text) return err(400, "BAD_REQUEST", "kind (deploy, test or attest) and text are required");
    await env.DB.batch([
      env.DB.prepare("INSERT INTO reports (tg_user, kind, text, at) VALUES (?, ?, ?, ?)").bind(user, kind, text, now()),
      env.DB.prepare("DELETE FROM reports WHERE tg_user = ? AND kind = ? AND at < (SELECT MIN(at) FROM (SELECT at FROM reports WHERE tg_user = ? AND kind = ? ORDER BY at DESC LIMIT 5))").bind(user, kind, user, kind),
    ]);
    await tell(api, user, text);
    return json({ ok: true });
  }

  if (path === "/cli/announce" && req.method === "POST") {
    const name = String(b?.group ?? "").trim();
    if (!name || !text) return err(400, "BAD_REQUEST", "group and text are required");
    const g = await env.DB.prepare("SELECT chat_id, title, allowed, last_announce FROM groups WHERE lower(title) = lower(?) OR CAST(chat_id AS TEXT) = ?")
      .bind(name, name)
      .first<{ chat_id: number; title: string; allowed: number; last_announce: number }>();
    if (!g) return err(404, "NO_GROUP", `The bot is not in a group called "${name}". Add it to the group first.`);
    if (!g.allowed) return err(403, "NOT_ALLOWED", `${g.title} has not allowed announcements. A group admin runs /allow there.`);
    try {
      const m = await api.getChatMember(g.chat_id, user);
      if (m.status !== "administrator" && m.status !== "creator") return err(403, "NOT_ADMIN", `Only admins of ${g.title} can announce there.`);
    } catch {
      return err(403, "NOT_ADMIN", `Only admins of ${g.title} can announce there.`);
    }
    const t = now();
    const wait = g.last_announce + ANNOUNCE_GAP_SECONDS - t;
    if (wait > 0) return json({ error: { code: "RATE_LIMITED", message: `One announcement a minute per group. Try again in ${wait}s.` }, retryAfter: wait }, 429);
    // claim the minute before sending, so two posts at once cannot both pass
    const claimed = await env.DB.prepare("UPDATE groups SET last_announce = ? WHERE chat_id = ? AND last_announce = ?").bind(t, g.chat_id, g.last_announce).run();
    if (!claimed.meta.changes) return json({ error: { code: "RATE_LIMITED", message: "One announcement a minute per group." }, retryAfter: ANNOUNCE_GAP_SECONDS }, 429);
    return (await tell(api, g.chat_id, text)) ? json({ ok: true, group: g.title }) : err(502, "TELEGRAM", "Telegram refused the post. Is the bot still in the group?");
  }

  return err(404, "NOT_FOUND", "unknown CLI route");
}
