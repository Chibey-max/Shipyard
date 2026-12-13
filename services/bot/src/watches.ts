// Signals watches (SIG-03) in D1, and the chain follower the cron runs. Signals' WatchStore keeps them
// in a JSON file for a long-running process; a Worker has no disk, so the same rules live here.
import { TESTNET } from "@shipyard-me/sdk";
import { Follower, MAX_PER_CHAT, match, summarize, watchKey, type Alert, type Subscription, type TxSummary, type Watch } from "@shipyard-me/signals";
import { uaFetch } from "./chain.ts";
import type { Env } from "./env.ts";

const encode = (w: Watch) => JSON.stringify(w, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
const decode = (s: string): Watch => {
  const w = JSON.parse(s) as Watch & { minUmec?: string };
  return w.kind === "transfers" ? { kind: "transfers", minUmec: BigInt(w.minUmec ?? "0") } : w;
};

export async function listWatches(env: Env, chatId: number): Promise<Watch[]> {
  const r = await env.DB.prepare("SELECT watch FROM watches WHERE chat_id = ? ORDER BY rowid").bind(chatId).all<{ watch: string }>();
  return r.results.map((x) => decode(x.watch));
}

export async function addWatch(env: Env, chatId: number, w: Watch): Promise<"added" | "exists" | "full"> {
  const mine = await listWatches(env, chatId);
  if (mine.some((m) => watchKey(m) === watchKey(w))) return "exists";
  if (mine.length >= MAX_PER_CHAT) return "full";
  await env.DB.prepare("INSERT INTO watches (chat_id, key, watch) VALUES (?, ?, ?)").bind(chatId, watchKey(w), encode(w)).run();
  return "added";
}

export async function removeWatch(env: Env, chatId: number, w: Watch | "all"): Promise<number> {
  const r = w === "all" ? await env.DB.prepare("DELETE FROM watches WHERE chat_id = ?").bind(chatId).run() : await env.DB.prepare("DELETE FROM watches WHERE chat_id = ? AND key = ?").bind(chatId, watchKey(w)).run();
  return r.meta.changes;
}

async function allSubs(env: Env): Promise<Subscription[]> {
  const r = await env.DB.prepare("SELECT chat_id, watch FROM watches").all<{ chat_id: number; watch: string }>();
  return r.results.map((x) => ({ chatId: String(x.chat_id), watch: decode(x.watch) }));
}

type Searched = { height: string; tx: string; tx_result: { code: number; events: never[] } };

/**
 * Every transaction since `from` (exclusive) up to `to`, by height, through CometBFT's tx_search: one
 * request for a minute of blocks instead of two per block, which keeps a cron run inside the free
 * plan's 50 requests.
 */
export async function txsBetween(from: number, to: number, f: typeof fetch = uaFetch, pages = 3): Promise<TxSummary[]> {
  const out: TxSummary[] = [];
  for (let page = 1; page <= pages; page++) {
    const q = encodeURIComponent(`"tx.height>${from} AND tx.height<=${to}"`);
    const res = await f(`${TESTNET.rpc}/tx_search?query=${q}&page=${page}&per_page=100&order_by=%22asc%22`, { signal: AbortSignal.timeout(15_000) });
    const b = (await res.json()) as { result?: { txs: Searched[]; total_count: string }; error?: { data?: string } };
    if (!res.ok || !b.result) throw new Error(`tx_search: ${b.error?.data ?? res.status}`);
    const byHeight = new Map<number, Searched[]>();
    for (const t of b.result.txs) byHeight.set(Number(t.height), [...(byHeight.get(Number(t.height)) ?? []), t]);
    for (const [h, list] of byHeight) out.push(...summarize(h, list.map((t) => t.tx), list.map((t) => t.tx_result)));
    if (page * 100 >= Number(b.result.total_count)) break;
  }
  return out;
}

/**
 * One cron step of the alerts: the blocks since the last run, matched against every watch. After a long
 * gap it starts again at the tip, as Signals does: a late alert is worth less than a timely one.
 */
export async function followChain(env: Env, maxBehind = 60): Promise<Alert[]> {
  const subs = await allSubs(env);
  if (!subs.length) return []; // nothing to match: no chain reads, and the next watch starts at the tip
  const follower = new Follower({ fetch: uaFetch });
  const tip = await follower.tip();
  const saved = await env.DB.prepare("SELECT v FROM state WHERE k = 'height'").first<{ v: string }>();
  let from = Number(saved?.v ?? 0);
  if (!from || tip - from > maxBehind) from = tip - 1;
  await env.DB.prepare("INSERT OR REPLACE INTO state (k, v) VALUES ('height', ?)").bind(String(tip)).run();
  if (tip <= from) return [];
  const txs = await txsBetween(from, tip);
  if (subs.some((s) => s.watch.kind === "deploys")) await follower.enrich(txs);
  return match(subs, txs, TESTNET);
}
