// The Signals chain-alert worker (SIG-03): follow blocks, match watches, deliver alerts.
import type { Network } from "@shipyard-me/sdk";
import type { Deliver } from "./deliver.ts";
import type { Follower } from "./follow.ts";
import { match } from "./match.ts";
import type { WatchStore } from "./store.ts";

export interface TickResult {
  blocks: number;
  alerts: number;
  /** seconds from the newest block's time to delivery */
  lagSeconds: number | null;
}

/** One poll: new blocks, their alerts, delivered in block order. */
export async function tick(follower: Follower, store: WatchStore, deliver: Deliver, net: Network, now = Date.now): Promise<TickResult> {
  const blocks = await follower.next();
  let alerts = 0;
  let lag: number | null = null;
  for (const b of blocks) {
    const found = match(store.all(), b.txs, net);
    for (const a of found) {
      await deliver(a);
      alerts++;
    }
    if (found.length) lag = Math.round((now() - Date.parse(b.time)) / 1000);
  }
  return { blocks: blocks.length, alerts, lagSeconds: lag };
}

export async function runForever(follower: Follower, store: WatchStore, deliver: Deliver, net: Network, everyMs = 3_000): Promise<never> {
  for (;;) {
    try {
      const r = await tick(follower, store, deliver, net);
      if (r.alerts) console.log(JSON.stringify({ event: "alerts", height: follower.height, ...r }));
    } catch (e) {
      console.log(JSON.stringify({ event: "tick_failed", message: (e as Error).message.slice(0, 200) }));
    }
    await new Promise((r) => setTimeout(r, everyMs));
  }
}
