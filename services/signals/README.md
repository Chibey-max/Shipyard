# Shipyard Signals: chain alerts

Follows new ME Hub blocks and alerts a chat when something it watches happens (SIG-03). The bot
parses `/watch` and `/unwatch` with this package and keeps the watches; this worker matches them
against every block.

| Command | Alerts on |
| --- | --- |
| `/watch <me1 or 0x address>` | any transaction from, to or calling that account (me1 and 0x are the same account), including failed ones |
| `/watch meid` | new ME IDs (`create_did`) and ME ID status changes (`update_did_status`) |
| `/watch deploys` | new EVM contracts (with the address from the receipt) and CosmWasm instantiations |
| `/watch transfers <MEC>` | MEC transfers of at least that amount, bank or EVM value; fees are left out |
| `/unwatch <same arguments>`, `/unwatch all` | stop one watch, or all of a chat's |

Each alert is a few lines with the block and an explorer link. A chat holds at most 20 watches.

## How it follows the chain

- Polls ME testnet's CometBFT RPC every 3 seconds. Blocks come about every 5 seconds.
- Reads `/block` (for the transaction hashes) and `/block_results` (for events) for each new block.
- New EVM contracts get their address from `eth_getTransactionReceipt`.
- More than 6 blocks behind (about 30 seconds, after a restart or an outage), it skips to the tip,
  because a late alert is worth less than a timely one.

Measured on ME testnet on Dec 11 2026: alerts were delivered 8 to 11 seconds after the block's time,
inside the 30-second target.

## Run it

```bash
pnpm --filter @shipyard-me/signals start -- --watch deploys --watch "transfers 10"   # print alerts
pnpm --filter @shipyard-me/signals start                                             # watches from SIGNALS_WATCHES
```

| Variable | |
| --- | --- |
| `SIGNALS_WATCHES` | the watches file the bot writes (default `data/watches.json`) |
| `SIGNALS_WEBHOOK_URL`, `SIGNALS_WEBHOOK_SECRET` | POST each alert to the bot, which sends it through its queue (SIG-04) |
| `TELEGRAM_BOT_TOKEN` | without a webhook, send straight to Telegram, paced to 3 seconds per chat |

With neither, alerts print to stdout.

## In the bot

```ts
import { WatchStore, parseWatch, describeWatch } from "@shipyard-me/signals";

const watches = new WatchStore(process.env.SIGNALS_WATCHES);
bot.command("watch", (ctx) => {
  const p = parseWatch(ctx.match);
  if ("error" in p) return ctx.reply(p.error);
  const r = watches.add(String(ctx.chat.id), p.watch);
  return ctx.reply(r === "added" ? `Watching ${describeWatch(p.watch)}.` : r === "exists" ? "Already watching that." : "This chat has 20 watches already.");
});
```

## Test

`pnpm --filter @shipyard-me/signals test` uses event shapes copied from ME testnet.
`SHIPYARD_TESTNET=1 pnpm --filter @shipyard-me/signals test:testnet` reads block 5788440 live.
