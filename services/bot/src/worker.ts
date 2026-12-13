// The Worker: Telegram's webhook, the CLI's routes, the MetaMask and Keplr page, and the cron.
import { Api } from "grammy";
import type { Update } from "grammy/types";
type UserFromGetMe = Awaited<ReturnType<Api["getMe"]>>;
import { makeBot } from "./bot.ts";
import { cliRoute } from "./cli.ts";
import { cron } from "./cron.ts";
import { apiOptions, type Env } from "./env.ts";
import { webRoute } from "./web.ts";

interface ExecutionContext {
  waitUntil(p: Promise<unknown>): void;
}

const UPDATES = ["message", "callback_query", "chat_join_request", "chat_member", "my_chat_member"] as const;

const COMMANDS = [
  { command: "meid", description: "An address's ME ID and level" },
  { command: "tx", description: "A transaction by hash" },
  { command: "doctor", description: "What an ME error means and the fix" },
  { command: "deploy", description: "Your latest deploy, from the linked CLI" },
  { command: "watch", description: "Chain alerts: address, meid, deploys, transfers" },
  { command: "watches", description: "What this chat watches" },
  { command: "link", description: "Pair with shipyard login --telegram" },
  { command: "help", description: "Everything the bot does" },
];
const ADMIN_COMMANDS = [
  { command: "gate", description: "on, off, or level 1 or 2" },
  { command: "status", description: "The gate and verified seats" },
  { command: "allow", description: "Let admins announce here from the CLI" },
  ...COMMANDS,
];

/** Constant-time compare, so the secret cannot be guessed a byte at a time. */
function same(a: string, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function botInfo(env: Env): Promise<UserFromGetMe | undefined> {
  const r = await env.DB.prepare("SELECT v FROM state WHERE k = 'me'").first<{ v: string }>();
  return r ? (JSON.parse(r.v) as UserFromGetMe) : undefined;
}

/** One-time: records who the bot is, points Telegram's webhook here, and sets the command menus. */
async function setup(env: Env, origin: string): Promise<Response> {
  const api = new Api(env.TELEGRAM_BOT_TOKEN, apiOptions(env));
  const me = await api.getMe();
  await env.DB.batch([
    env.DB.prepare("INSERT OR REPLACE INTO state (k, v) VALUES ('me', ?)").bind(JSON.stringify(me)),
    env.DB.prepare("INSERT OR REPLACE INTO state (k, v) VALUES ('username', ?)").bind(me.username),
  ]);
  await api.setWebhook(`${origin}/telegram`, { secret_token: env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: [...UPDATES], drop_pending_updates: true });
  await api.setMyCommands(COMMANDS);
  await api.setMyCommands(ADMIN_COMMANDS, { scope: { type: "all_chat_administrators" } });
  await api.setMyDescription("Shipyard for ME Network: admit only people with a real ME ID, and get ME developer tools and chain alerts in Telegram.");
  return Response.json({ ok: true, bot: me.username, webhook: `${origin}/telegram` });
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    try {
      if (path === "/telegram" && req.method === "POST") {
        if (!same(req.headers.get("x-telegram-bot-api-secret-token") ?? "", env.TELEGRAM_WEBHOOK_SECRET)) return new Response("forbidden", { status: 403 });
        const update = (await req.json()) as Update;
        // Answer Telegram at once and work after: Doctor can take longer than Telegram waits.
        ctx.waitUntil(
          (async () => {
            const bot = makeBot(env, url.origin, await botInfo(env));
            if (!bot.isInited()) await bot.init();
            await bot.handleUpdate(update);
          })().catch((e) => console.log(JSON.stringify({ event: "update_failed", message: String((e as Error).message).slice(0, 200) }))),
        );
        return new Response("ok");
      }
      if (path === "/setup" && req.method === "POST") {
        if (!same(req.headers.get("authorization") ?? "", `Bearer ${env.TELEGRAM_WEBHOOK_SECRET}`)) return new Response("forbidden", { status: 403 });
        return await setup(env, url.origin);
      }
      if (path.startsWith("/cli/")) return await cliRoute(env, new Api(env.TELEGRAM_BOT_TOKEN, apiOptions(env)), req, path);
      const page = await webRoute(env, new Api(env.TELEGRAM_BOT_TOKEN, apiOptions(env)), req, path);
      if (page) return page;
      if (path === "/" || path === "/health") {
        const me = await env.DB.prepare("SELECT v FROM state WHERE k = 'username'").first<{ v: string }>();
        return Response.json({ service: "shipyard-bot", ok: true, bot: me?.v ?? null, network: "testnet" });
      }
      return new Response("not found", { status: 404 });
    } catch (e) {
      console.log(JSON.stringify({ event: "request_failed", path, message: String((e as Error).message).slice(0, 200) }));
      return Response.json({ error: { code: "INTERNAL", message: "internal error" } }, { status: 500 });
    }
  },

  async scheduled(_event: unknown, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(cron(env));
  },
};
