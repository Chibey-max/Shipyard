# Shipyard bot

The Telegram bot for ME Network, on Cloudflare Workers with D1 (free plan). ME testnet only.

- **ME ID Gate (BOT-01, BOT-02):** a gated group admits only people with an active ME ID at the group's level, one seat per ME ID.
- **Admin commands (BOT-03):** `/gate on`, `/gate off`, `/gate level 1|2`, `/allow`, `/disallow`, `/status`.
- **Developer commands (BOT-04):** `/meid`, `/tx`, `/doctor`, `/deploy`. They return the same data as the CLI.
- **CLI link (BOT-05, CLI-07):** `/link <code>` pairs a chat with `shipyard login --telegram`. After that, `shipyard notify`, `shipyard announce` and the automatic deploy, test and attest reports arrive there (SIG-01, SIG-02).
- **Chain alerts (SIG-03, SIG-04):** `/watch`, `/unwatch`, `/watches`, using the Signals matcher and its paced Telegram sender.

The bot holds no wallet key and signs nothing. Shipyard's three attesters check every wallet proof and ME ID, and the bot reads their signed answer.

## How a join works

1. An admin makes the bot an admin with the "Invite users via link" right, runs `/gate on`, and turns on join requests ("Request admin approval" on an invite link, or "Approve new members" in a public group).
2. Someone asks to join. Within Telegram's 5-minute window for messaging people who have not started the bot, the bot sends them a private message with two choices:
   - **ME Pass:** they send their me1 address in chat. The bot shows an exact amount (under 0.001 MEC) and a memo to send to the attesters' address. The cron asks the attesters every minute until the transfer is seen. "I have sent it" checks at once.
   - **MetaMask or Keplr:** a button opens `/v/<id>`, a page this Worker serves. The wallet signs the attesters' message, which is free and sends no transaction. The Worker then asks the attesters itself, so the page cannot hand it a proof.
3. When 2 of 3 attesters agree, the seat is written under `UNIQUE (chat_id, did_hash)`:
   - If the insert succeeds, the request is approved.
   - If a second Telegram account tries to use the same ME ID, the insert fails and the request is declined with the reason.
4. Other final refusals are also declined at once with the reason: no ME ID, an inactive ME ID, a level that is too low, or a wallet that is not linked. A request with no proof after 10 minutes is declined.
5. Each seat's ME ID is read again every 24 hours. A member whose ME ID is gone, inactive, changed or below the group's level is removed, and told why. A seat is freed when its member leaves.

A person who has already proved a wallet can join another gated group at once: the bot re-reads that ME ID live.

## The cron (every minute)

The free plan allows 50 outbound requests per run, so each step takes only a few items. Anything left over waits a minute.

| Step | Per run |
|---|---|
| Decline requests older than 10 minutes | 5 |
| Ask the attesters about pending ME Pass transfers | 4 |
| Re-read the ME ID of the seats checked longest ago | 5 |
| Chain alerts: one `tx_search` for every block since the last run, matched against every watch | 15 alerts |

## Routes

| Route | For |
|---|---|
| `POST /telegram` | Telegram's webhook. Checks `X-Telegram-Bot-Api-Secret-Token`. |
| `POST /setup` | One-time, with `Authorization: Bearer <TELEGRAM_WEBHOOK_SECRET>`. Sets the webhook, the command menus and the description. |
| `GET /v/<id>`, `POST /v/<id>/challenge`, `POST /v/<id>/proof` | The MetaMask and Keplr page. |
| `POST /cli/code`, `GET /cli/me` | `shipyard login --telegram`. Codes last 10 minutes; only sha256 of the token is stored. |
| `POST /cli/notify`, `/cli/report`, `/cli/announce` | The CLI, with `Authorization: Bearer <token>`. An announcement needs the group's `/allow`, and the sender must be an admin there. At most 1 a minute per group. |
| `GET /health` | Status. |

## Deploy

From `services/bot`:

```sh
npx wrangler d1 create shipyard-bot              # put the database_id in wrangler.toml
npx wrangler d1 migrations apply shipyard-bot --remote
npx wrangler secret put TELEGRAM_BOT_TOKEN        # from BotFather
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET   # any long random string
npx wrangler deploy
curl -X POST https://<worker>/setup -H "authorization: Bearer <TELEGRAM_WEBHOOK_SECRET>"
```

In BotFather, run `/setjoingroups` to Enable and `/setprivacy` to Enable. The bot needs commands only, not every group message.

The CLI looks for the bot at `https://shipyard-bot.shipyard-me-attester.workers.dev`. If it is deployed anywhere else, run `shipyard config set botUrl <url>`.

## Develop

```sh
pnpm test          # D1 on node:sqlite with the real migration, and a local Telegram stand-in
pnpm typecheck
npx wrangler dev --var TELEGRAM_BOT_TOKEN:<token> --var TELEGRAM_WEBHOOK_SECRET:<secret>
```

Data stored: Telegram user and chat IDs, the main me1 address, keccak256 of the DID, and the KYC level. No DIDs, names or documents are stored.
