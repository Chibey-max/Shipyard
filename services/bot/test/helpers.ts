// Test stand-ins: D1 on node:sqlite with the real migration, a local Telegram Bot API that records every
// call, and a way to drive the Worker's fetch and cron. Product code never uses these.
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { DatabaseSync } from "node:sqlite";
import type { AddressInfo } from "node:net";
import type { D1Database, D1Statement, Env } from "../src/env.ts";
import worker from "../src/worker.ts";

export function d1(): D1Database {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../migrations/0001_init.sql", import.meta.url), "utf8"));
  const stmt = (sql: string, params: unknown[] = []): D1Statement & { exec(): unknown } => ({
    bind: (...v: unknown[]) => stmt(sql, v),
    first: async <T>() => (db.prepare(sql).get(...(params as never[])) as T) ?? null,
    all: async <T>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[], meta: { changes: 0 } }),
    run: async () => ({ results: [], meta: { changes: Number(db.prepare(sql).run(...(params as never[])).changes) } }),
    exec: () => db.prepare(sql).run(...(params as never[])),
  });
  return {
    prepare: (sql) => stmt(sql),
    batch: async (list) => {
      db.exec("BEGIN");
      try {
        const out = [];
        for (const s of list) out.push(await s.run());
        db.exec("COMMIT");
        return out;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
}

export const BOT_ID = 900;
export interface Call {
  method: string;
  body: Record<string, any>;
}

/** A Telegram Bot API that answers like the real one for the methods the bot uses, and records each call. */
export async function fakeTelegram(): Promise<{ root: string; calls: Call[]; admins: Set<number>; botRights: { can_invite_users: boolean }; close(): Promise<void>; sent(chatId: number): string[] }> {
  const calls: Call[] = [];
  const admins = new Set<number>();
  const botRights = { can_invite_users: true };
  let id = 1;
  const server: Server = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const method = String(req.url).split("/").pop()!;
      const body = raw ? JSON.parse(raw) : {};
      calls.push({ method, body });
      let result: unknown = true;
      if (method === "getMe") result = { id: BOT_ID, is_bot: true, first_name: "Shipyard", username: "shipyard_test_bot", can_join_groups: true, can_read_all_group_messages: false, supports_inline_queries: false };
      if (method === "sendMessage") result = { message_id: id++, date: 0, chat: { id: body.chat_id, type: "private" }, text: body.text };
      if (method === "getChatMember") {
        const user = { id: body.user_id, is_bot: body.user_id === BOT_ID, first_name: "x" };
        result =
          body.user_id === BOT_ID
            ? { status: "administrator", user, can_invite_users: botRights.can_invite_users, can_be_edited: false, is_anonymous: false, can_manage_chat: true, can_delete_messages: true, can_manage_video_chats: false, can_restrict_members: true, can_promote_members: false, can_change_info: false, can_post_stories: false, can_edit_stories: false, can_delete_stories: false }
            : admins.has(body.user_id)
              ? { status: "administrator", user, can_invite_users: true, can_be_edited: false, is_anonymous: false }
              : { status: "member", user };
      }
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ ok: true, result }));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const root = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    root,
    calls,
    admins,
    botRights,
    close: () => new Promise((r) => server.close(() => r())),
    sent: (chatId) => calls.filter((c) => c.method === "sendMessage" && c.body.chat_id === chatId).map((c) => String(c.body.text)),
  };
}

export const SECRET = "test-webhook-secret-0123456789";
export const ORIGIN = "https://bot.test";

export function env(DB: D1Database, root: string): Env {
  return { DB, TELEGRAM_BOT_TOKEN: "123:TEST", TELEGRAM_WEBHOOK_SECRET: SECRET, SIGNERS: "http://127.0.0.1:9/a,http://127.0.0.1:9/b,http://127.0.0.1:9/c", DOCTOR_URL: "http://127.0.0.1:9", TELEGRAM_API_ROOT: root };
}

/** Calls the Worker and waits for the work it does after answering. */
export async function call(e: Env, path: string, init: RequestInit = {}): Promise<Response> {
  const pending: Promise<unknown>[] = [];
  const res = await worker.fetch(new Request(ORIGIN + path, init), e, { waitUntil: (p) => pending.push(p) });
  await Promise.all(pending);
  return res;
}

let updateId = 1;
/** Sends one Telegram update through the webhook, as Telegram would. */
export function update(e: Env, u: Record<string, unknown>): Promise<Response> {
  return call(e, "/telegram", { method: "POST", headers: { "x-telegram-bot-api-secret-token": SECRET, "content-type": "application/json" }, body: JSON.stringify({ update_id: updateId++, ...u }) });
}

const GROUP = { id: -1001, type: "supergroup", title: "ME Builders" };
let msgId = 1;
export function command(e: Env, from: number, text: string, chat: Record<string, unknown> = GROUP): Promise<Response> {
  const cmd = text.split(/\s/)[0]!;
  return update(e, {
    message: { message_id: msgId++, date: Math.floor(Date.now() / 1000), chat, from: { id: from, is_bot: false, first_name: "u" }, text, entities: text.startsWith("/") ? [{ type: "bot_command", offset: 0, length: cmd.length }] : [] },
  });
}
export const dm = (from: number) => ({ id: from, type: "private", first_name: "u" });
export { GROUP };

export function joinRequest(e: Env, from: number): Promise<Response> {
  return update(e, { chat_join_request: { chat: GROUP, from: { id: from, is_bot: false, first_name: "u" }, user_chat_id: from, date: Math.floor(Date.now() / 1000) } });
}
