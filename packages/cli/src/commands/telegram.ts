// The terminal side of the Telegram bot (CLI-07, SIG-01, SIG-02).
//   shipyard login --telegram          pair this machine with your Telegram account (/link <code>)
//   shipyard notify "<text>"            message yourself
//   shipyard announce --group <name> "<text>"   post to a group that ran /allow, where you are an admin
// After pairing, deploy, test and attest send a short report to your chat. The token is a credential, so
// it lives in its own file next to the config (mode 600), never in config.json.
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { configPath } from "../config.ts";
import { CliError, type Context } from "../context.ts";
import type { Output } from "../output.ts";

/** The hosted bot Worker. SHIPYARD_BOT_URL or `shipyard config set botUrl` overrides it. */
export const DEFAULT_BOT_URL = "https://shipyard-bot.shipyard-me-attester.workers.dev";

interface Saved {
  token: string;
  botUrl: string;
  linkedAt: string;
}

export const linkFile = (env: NodeJS.ProcessEnv) => join(dirname(configPath(env)), "telegram.json");
const botUrl = (ctx: Context) => (ctx.env.SHIPYARD_BOT_URL || DEFAULT_BOT_URL).replace(/\/+$/, "");

function saved(ctx: Context): Saved | null {
  const f = linkFile(ctx.env);
  if (!existsSync(f)) return null;
  try {
    const s = JSON.parse(readFileSync(f, "utf8")) as Saved;
    return typeof s.token === "string" && /^[0-9a-f]{64}$/.test(s.token) ? s : null;
  } catch {
    return null;
  }
}

async function call(ctx: Context, base: string, path: string, init: RequestInit = {}, timeoutMs = 15_000): Promise<{ status: number; body: any }> {
  const f = ctx.fetch ?? fetch;
  let res: Response;
  try {
    res = await f(base + path, { ...init, headers: { "content-type": "application/json", "user-agent": "shipyard-cli", ...init.headers }, signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) {
    throw new CliError(`the Shipyard bot did not answer: ${(e as Error).message}`, "UNREACHABLE", `Is ${base} right? Set it with shipyard config set botUrl <url>.`);
  }
  return { status: res.status, body: await res.json().catch(() => null) };
}

function linked(ctx: Context): Saved {
  const s = saved(ctx);
  if (!s) throw new CliError("not linked to Telegram", "NOT_LINKED", "Run shipyard login --telegram first.");
  return s;
}

export interface LoginOptions {
  /** ms between checks while waiting for /link (tests use 0) */
  pollMs?: number;
}

/** shipyard login --telegram (BOT-05): shows a one-time code and waits until /link <code> is sent to the bot. */
export async function loginTelegram(ctx: Context, opts: LoginOptions = {}): Promise<Output> {
  const base = botUrl(ctx);
  const r = await call(ctx, base, "/cli/code", { method: "POST", body: "{}" });
  if (r.status !== 200 || !r.body?.code) throw new CliError(`the bot refused to make a code (${r.status})`, "BOT_ERROR");
  const { code, token, expiresAt, bot } = r.body as { code: string; token: string; expiresAt: number; bot: string | null };
  ctx.log(`Send this to ${bot ? `@${bot} (https://t.me/${bot})` : "the Shipyard bot"} in Telegram, within 10 minutes:\n\n  /link ${code}\n\nWaiting...`);
  const auth = { authorization: `Bearer ${token}` };
  for (;;) {
    const me = await call(ctx, base, "/cli/me", { headers: auth });
    if (me.status === 200) break;
    if (Date.now() / 1000 > expiresAt) throw new CliError("the code expired before /link arrived", "EXPIRED", "Run shipyard login --telegram again.");
    await new Promise((res) => setTimeout(res, opts.pollMs ?? 2000));
  }
  const f = linkFile(ctx.env);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify({ token, botUrl: base, linkedAt: new Date().toISOString() } satisfies Saved, null, 2) + "\n", { mode: 0o600 });
  chmodSync(f, 0o600);
  return { json: { linked: true, bot, file: f }, text: `Linked to Telegram${bot ? ` (@${bot})` : ""}. deploy, test and attest now report to your chat; shipyard notify sends a message.\nToken saved in ${f}` };
}

export function logoutTelegram(ctx: Context): Output {
  const f = linkFile(ctx.env);
  const had = existsSync(f);
  rmSync(f, { force: true });
  return { json: { linked: false }, text: had ? "Unlinked on this machine. Send /unlink to the bot to drop it there too." : "This machine was not linked." };
}

/** shipyard notify "<text>" (SIG-01) */
export async function notify(ctx: Context, text: string | undefined): Promise<Output> {
  if (!text?.trim()) throw new CliError("give the text to send", "INPUT", 'shipyard notify "deploy done"');
  const s = linked(ctx);
  const r = await call(ctx, s.botUrl, "/cli/notify", { method: "POST", headers: { authorization: `Bearer ${s.token}` }, body: JSON.stringify({ text }) });
  if (r.status !== 200) throw new CliError(r.body?.error?.message ?? `the bot answered ${r.status}`, r.body?.error?.code ?? "BOT_ERROR");
  return { json: { sent: true }, text: "Sent to your Telegram." };
}

/** shipyard announce --group <name> "<text>" (SIG-02) */
export async function announce(ctx: Context, group: string | undefined, text: string | undefined): Promise<Output> {
  if (!group?.trim()) throw new CliError("name the group", "INPUT", 'shipyard announce --group "ME Builders" "v1 is live"');
  if (!text?.trim()) throw new CliError("give the text to post", "INPUT", 'shipyard announce --group "ME Builders" "v1 is live"');
  const s = linked(ctx);
  const r = await call(ctx, s.botUrl, "/cli/announce", { method: "POST", headers: { authorization: `Bearer ${s.token}` }, body: JSON.stringify({ group, text }) });
  if (r.status !== 200) throw new CliError(r.body?.error?.message ?? `the bot answered ${r.status}`, r.body?.error?.code ?? "BOT_ERROR");
  return { json: { posted: true, group: r.body.group }, text: `Posted to ${r.body.group}.` };
}

/**
 * SIG-01: after deploy, test and attest, a short report to the linked chat. Never fails the command:
 * not linked, or the bot is down, and it is skipped. Waits at most 5 seconds.
 */
export async function autoReport(ctx: Context, kind: "deploy" | "test" | "attest", out: Output): Promise<boolean> {
  const s = saved(ctx);
  if (!s) return false;
  const head = { deploy: "shipyard deploy", test: "shipyard test", attest: "shipyard attest" }[kind];
  const verdict = out.ok === false ? "FAILED" : "done";
  const body = out.text.replace(/\x1b\[[0-9;]*m/g, "").trim().split("\n").slice(0, 25).join("\n");
  try {
    const r = await call(ctx, s.botUrl, "/cli/report", { method: "POST", headers: { authorization: `Bearer ${s.token}` }, body: JSON.stringify({ kind, text: `${head}: ${verdict} (${ctx.net.name})\n${body}`.slice(0, 3500) }) }, 5_000);
    return r.status === 200;
  } catch {
    return false;
  }
}
