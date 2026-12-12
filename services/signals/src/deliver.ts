// Where alerts go. The bot's own send queue (SIG-04) is the main path: the worker POSTs each alert to
// its webhook. Without a bot, alerts print to stdout, or go straight to Telegram at a pace inside its
// limits (about 30 messages a second overall, 20 a minute per group).
import type { Alert } from "./match.ts";

export type Deliver = (alert: Alert) => Promise<void>;

export const stdoutSink: Deliver = async (a) => {
  process.stdout.write(`\n[${a.chatId}] ${a.text}\n`);
};

export function webhookSink(url: string, secret?: string, f: typeof fetch = fetch): Deliver {
  return async (a) => {
    const res = await f(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...(secret ? { authorization: `Bearer ${secret}` } : {}) },
      body: JSON.stringify(a),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`webhook answered ${res.status}`);
  };
}

/** Telegram Bot API sendMessage, paced: 40 ms between any two messages, 3 s between two to one chat. */
export function telegramSink(token: string, f: typeof fetch = fetch, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms)), now = Date.now): Deliver {
  let lastAny = 0;
  const lastChat = new Map<string, number>();
  let chain = Promise.resolve();
  const send = async (a: Alert) => {
    const wait = Math.max(lastAny + 40, (lastChat.get(a.chatId) ?? 0) + 3_000) - now();
    if (wait > 0) await sleep(wait);
    lastAny = now();
    lastChat.set(a.chatId, lastAny);
    const res = await f(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: a.chatId, text: a.text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 429) {
      const b = (await res.json().catch(() => ({}))) as { parameters?: { retry_after?: number } };
      await sleep((b.parameters?.retry_after ?? 3) * 1_000);
      return send(a);
    }
    if (!res.ok) throw new Error(`Telegram answered ${res.status}`);
  };
  // one at a time, in order
  return (a) => (chain = chain.then(() => send(a)).catch((e: Error) => console.log(JSON.stringify({ event: "deliver_failed", message: e.message }))));
}
