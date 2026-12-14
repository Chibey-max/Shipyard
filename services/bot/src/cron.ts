// The every-minute job. Each step takes a few items at most, so one run stays inside the free plan's
// 50 outbound requests, and anything left waits a minute:
//   1. decline join requests with no proof after 10 minutes (BOT-01)
//   2. ask the attesters about pending ME Pass transfers
//   3. re-read the ME ID behind the seats checked longest ago; remove members whose ME ID no longer counts
//   4. chain alerts for every watch, sent at Telegram's pace (SIG-03, SIG-04)
import { Api } from "grammy";
import { telegramSink } from "@shipyard-me/signals";
import { didHash, meId } from "./chain.ts";
import { REQUEST_SECONDS, apiOptions, now, type Env } from "./env.ts";
import { decline, tell, type Challenge } from "./gate.ts";
import { checkTransfer } from "./pass.ts";
import { followChain } from "./watches.ts";

export const LIMITS = { declines: 5, transfers: 4, rechecks: 5, alerts: 15 };
const DAY = 86_400;

const log = (event: string, extra: Record<string, unknown> = {}) => console.log(JSON.stringify({ event, ...extra }));

export async function cron(env: Env, api = new Api(env.TELEGRAM_BOT_TOKEN, apiOptions(env))): Promise<Record<string, number>> {
  const t = now();
  const done = { declined: 0, transfers: 0, rechecked: 0, removed: 0, alerts: 0 };

  // 1. requests nobody proved in time
  const old = await env.DB.prepare("SELECT chat_id, tg_user FROM requests WHERE requested_at < ? LIMIT ?").bind(t - REQUEST_SECONDS, LIMITS.declines).all<{ chat_id: number; tg_user: number }>();
  for (const r of old.results) {
    await decline(env, api, r.chat_id, r.tg_user, "No proof arrived within 10 minutes. Ask to join again when you are ready.");
    done.declined++;
  }

  // 2. ME Pass transfers still inside their window
  const pending = await env.DB.prepare("SELECT * FROM challenges WHERE status = 'transfer' AND expires_at >= ? ORDER BY issued_at LIMIT ?").bind(t, LIMITS.transfers).all<Challenge>();
  for (const ch of pending.results) {
    try {
      await checkTransfer(env, api, ch, false);
      done.transfers++;
    } catch (e) {
      log("transfer_check_failed", { message: (e as Error).message.slice(0, 160) });
    }
  }
  await env.DB.prepare("UPDATE challenges SET status = 'expired' WHERE status IN ('open', 'address', 'transfer') AND expires_at < ?").bind(t).run();
  await env.DB.prepare("DELETE FROM challenges WHERE issued_at < ?").bind(t - 7 * DAY).run();
  await env.DB.prepare("DELETE FROM link_codes WHERE created_at < ?").bind(t - REQUEST_SECONDS).run();

  // 3. the daily re-check, a few seats a minute
  const due = await env.DB.prepare("SELECT s.*, g.min_level, g.title FROM seats s JOIN groups g ON g.chat_id = s.chat_id WHERE s.checked_at < ? ORDER BY s.checked_at LIMIT ?")
    .bind(t - DAY, LIMITS.rechecks)
    .all<{ chat_id: number; tg_user: number; address: string; did_hash: string; min_level: number; title: string }>();
  for (const s of due.results) {
    let id;
    try {
      id = await meId(s.address);
    } catch {
      continue; // ME Hub did not answer: never remove anyone on an error
    }
    const why =
      id.status === "none" ? "the ME ID is gone" : id.status === "inactive" ? "the ME ID is now inactive" : didHash(id.did) !== s.did_hash ? "the wallet now holds a different ME ID" : id.level < s.min_level ? `the group now needs level ${s.min_level}` : null;
    if (!why) {
      await env.DB.prepare("UPDATE seats SET checked_at = ?, level = ? WHERE chat_id = ? AND tg_user = ?").bind(t, id.level, s.chat_id, s.tg_user).run();
      done.rechecked++;
      continue;
    }
    try {
      await api.banChatMember(s.chat_id, s.tg_user);
      await api.unbanChatMember(s.chat_id, s.tg_user, { only_if_banned: true }); // removed, free to ask again
    } catch (e) {
      log("remove_failed", { message: (e as Error).message.slice(0, 160) });
    }
    await env.DB.prepare("DELETE FROM seats WHERE chat_id = ? AND tg_user = ?").bind(s.chat_id, s.tg_user).run();
    await env.DB.prepare("DELETE FROM wallets WHERE tg_user = ? AND did_hash = ?").bind(s.tg_user, s.did_hash).run();
    await tell(api, s.tg_user, `You were removed from ${s.title}: in the daily ME ID check, ${why}. Ask to join again once your ME ID is active.`);
    done.removed++;
  }

  // 4. chain alerts
  try {
    const alerts = await followChain(env);
    if (alerts.length > LIMITS.alerts) log("alerts_dropped", { count: alerts.length - LIMITS.alerts });
    const send = telegramSink(env.TELEGRAM_BOT_TOKEN, env.TELEGRAM_API_ROOT ? (u, i) => fetch(String(u).replace("https://api.telegram.org", env.TELEGRAM_API_ROOT!), i) : fetch);
    for (const a of alerts.slice(0, LIMITS.alerts)) {
      await send(a);
      done.alerts++;
    }
  } catch (e) {
    log("alerts_failed", { message: (e as Error).message.slice(0, 160) });
  }

  if (Object.values(done).some(Boolean)) log("cron", done);
  return done;
}
