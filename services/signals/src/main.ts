// Runs the Signals worker.
//   pnpm --filter @shipyard-me/signals start                            watches from SIGNALS_WATCHES
//   pnpm --filter @shipyard-me/signals start -- --watch deploys --watch "transfers 10"   print to stdout
// Delivery: SIGNALS_WEBHOOK_URL (the bot), else TELEGRAM_BOT_TOKEN, else stdout.
import { parseArgs } from "node:util";
import { TESTNET } from "@shipyard-me/sdk";
import { stdoutSink, telegramSink, webhookSink } from "./deliver.ts";
import { Follower } from "./follow.ts";
import { WatchStore } from "./store.ts";
import { parseWatch } from "./watch.ts";
import { runForever } from "./worker.ts";

const { values } = parseArgs({ options: { watch: { type: "string", multiple: true } } });
const env = process.env;
const store = new WatchStore(values.watch?.length ? undefined : (env.SIGNALS_WATCHES ?? "data/watches.json"));
for (const w of values.watch ?? []) {
  const p = parseWatch(w);
  if ("error" in p) {
    console.error(p.error);
    process.exit(2);
  }
  store.add("stdout", p.watch);
}
const deliver = env.SIGNALS_WEBHOOK_URL ? webhookSink(env.SIGNALS_WEBHOOK_URL, env.SIGNALS_WEBHOOK_SECRET) : env.TELEGRAM_BOT_TOKEN ? telegramSink(env.TELEGRAM_BOT_TOKEN) : stdoutSink;
console.log(JSON.stringify({ event: "following", rpc: TESTNET.rpc, watches: store.all().length, deliver: env.SIGNALS_WEBHOOK_URL ? "webhook" : env.TELEGRAM_BOT_TOKEN ? "telegram" : "stdout" }));
await runForever(new Follower({ net: TESTNET }), store, deliver, TESTNET);
