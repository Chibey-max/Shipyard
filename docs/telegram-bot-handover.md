# Telegram bot: handover

For Patrick. The Telegram bot (BOT-01 to BOT-05), its Signals side (SIG-01, SIG-02, SIG-04) and the
CLI hooks (CLI-07) are yours again. This page says what already exists, what is left, and the
decisions and ME facts you need so you do not have to rediscover them.

Requirements and "done when" tests: `docs/product-requirements.md`, "Telegram bot" and "Signals".
Join flow, tables and limits: `docs/project-spec.md`, "Telegram ME ID Gate". Where this page and the
spec disagree, this page is newer.

## Status

| Part | State |
|---|---|
| Chain alerts engine (SIG-03) | Done, merged: `services/signals` |
| Telegram send queue (SIG-04) | Done inside Signals: `telegramSink` paces 40 ms between messages and 3 s per chat |
| Attesters, relayer, registry | Live on testnet, used by the CLI, MCP and the Verify page |
| Doctor API | Live: `https://shipyard-doctor.onrender.com` |
| Verify page (WEB-03) | In PR #23: `/verify?app=&min=&return=` |
| The bot itself (`services/bot`) | Not started |
| CLI-07 (`login --telegram`, `notify`, `announce`) | Not started |

## Decisions already made (Dec 12)

- **Testnet only.** The spec says the gate checks mainnet ME IDs; the hackathon rules say testnet. Use ME testnet everywhere.
- **Hosting: Cloudflare Workers + D1**, not Render or Postgres. Free, always on, no cold starts. Render's free
  hours are already shared by the attester and Doctor. grammY runs on Workers (`webhookCallback(bot, "cloudflare-mod")`).
  `services/attester/wrangler.toml` is a working Workers setup to copy (it uses `nodejs_compat`).
- **Webhook plus a cron every minute.** The webhook handles updates; the cron checks pending micro-transfers,
  declines join requests older than 10 minutes, and once a day re-checks every seat.
- **Wallet proof two ways:** the ME Pass micro-transfer entirely in chat, and the Verify page for MetaMask and
  Keplr. Both go through the attesters, so the bot never reads private data and never signs anything itself.

## What to build

### 1. `services/bot` (Worker + D1)

D1 tables. Store hashes, not DIDs, and no names:

```sql
CREATE TABLE groups (chat_id INTEGER PRIMARY KEY, gate_on INTEGER NOT NULL DEFAULT 0, min_level INTEGER NOT NULL DEFAULT 1, allowed INTEGER NOT NULL DEFAULT 0);
CREATE TABLE seats (chat_id INTEGER NOT NULL, tg_user INTEGER NOT NULL, address TEXT NOT NULL, did_hash TEXT NOT NULL, level INTEGER NOT NULL, verified_at INTEGER NOT NULL,
  PRIMARY KEY (chat_id, tg_user), UNIQUE (chat_id, did_hash));
CREATE TABLE challenges (id TEXT PRIMARY KEY, tg_user INTEGER NOT NULL, chat_id INTEGER, method TEXT NOT NULL, address TEXT, nonce TEXT NOT NULL, issued_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL, status TEXT NOT NULL);
CREATE TABLE links (tg_user INTEGER PRIMARY KEY, address TEXT, did_hash TEXT, level INTEGER, cli_code TEXT, linked_at INTEGER);
```

`UNIQUE (chat_id, did_hash)` is BOT-02: a second Telegram account with the same ME ID cannot take a seat.

### 2. Join flow (BOT-01, BOT-02)

1. The admin adds the bot as an admin with "invite users", turns on join requests, runs `/gate on`.
2. `chat_join_request` arrives. If the user is already linked (`links`) and their proof is live, check the seat and approve or decline at once.
3. Otherwise DM them with two choices. A join request lets the bot message the user even if they never started it, but only within 5 minutes, so send the DM straight away:
   - **ME Pass:** the bot asks for their me1 address, calls `GET /challenge` on the signers, and shows the exact amount and memo to send. The cron calls `POST /attest` with `proof: { type: "transfer" }` until it stops answering `TRANSFER_NOT_SEEN` (window: 10 minutes).
   - **MetaMask or Keplr:** a button to `https://<site>/verify?app=<group name>&min=<level>&return=<bot link>`, or a small page served by the bot Worker that runs the same calls. The returned 2 of 3 proof is posted back to the bot.
4. The proof carries `subject`, `didHash` and `kycLevel`. Insert the seat; a unique-constraint failure means "this ME ID already holds a seat in this group". Approve or decline the request and tell the user why.
5. Decline any request still pending after 10 minutes. Once a day, re-read each seat's ME ID; remove members whose ME ID is no longer active.

### 3. Commands

- Admin (BOT-03): `/gate on`, `/gate off`, `/gate level 1|2`, `/allow`, `/status`. Check the caller is a chat admin with `getChatMember`.
- Developer (BOT-04): `/meid <address>` (SDK `readMeId`), `/doctor <error>` (POST the Doctor API), `/tx <hash>` (SDK `RestClient.tx`), `/deploy` (latest report from the linked CLI).
- Signals (SIG-03): `/watch`, `/unwatch`, `/watches`. `parseWatch`, `WATCH_HELP`, `WatchStore` and `match` are already in `services/signals`. Move the store to D1, and run `tick` from the cron.
- Linking (BOT-05): `/link <code>` pairs the chat with a code from `shipyard login --telegram`.

### 4. CLI-07 (in `packages/cli`)

- `shipyard login --telegram`: ask the bot for a one-time code, show it, and save a token in the CLI config once `/link` succeeds.
- `shipyard notify "<text>"`: post to the linked chat.
- `shipyard announce --group <name>`: post to a group that ran `/allow`, at most 1 post a minute per group (SIG-02).
- Automatic reports after `deploy`, `test` and `attest` when linked (SIG-01).

## The services you call

All live on testnet. Each signer answers the same `/challenge`; you need 2 of 3 to agree.

| Service | URL |
|---|---|
| Attester 1 (also the relayer) | `https://shipyard-attester-render.onrender.com` |
| Attester 2 | `https://shipyard-attester.shipyard-me-attester.workers.dev` |
| Attester 3 | `https://shipyard-attester.vercel.app` |
| Doctor | `https://shipyard-doctor.onrender.com` (`POST /diagnose`) |

Attester API:

- `GET /health`: signer address, whether it accepts transfers, whether it relays.
- `GET /challenge?address=&nonce=0x<32 bytes>&issuedAt=<unix>`: the message to sign, and the transfer (`to`, `amountUmec`, `amountMec`, `memo`, `expiresAt`).
- `POST /attest` with `{ address, nonce, issuedAt, proof, minLevel, subject?, main? }`. `proof` is `{type:"personal_sign", signature}`, `{type:"keplr", signature, pubKey}` or `{type:"transfer"}`. Refusals come back as `{ error: { code, message } }`: `NO_ME_ID`, `INACTIVE`, `LEVEL_TOO_LOW`, `NOT_LINKED`, `PROOF_INVALID`, `TRANSFER_NOT_SEEN`, `STALE_REQUEST`, `HUB_ERROR`.
- `POST /relay` (attester 1 only): `{ attestation, signatures }` puts the proof in the registry.

`AttestClient` in `@shipyard-me/sdk` already does the challenge, the 2 of 3 collection and the relay. `packages/cli/src/commands/attest.ts` shows it end to end, including the transfer wait.

## ME facts that will bite

- MEC has 8 decimals: 1 MEC = 100,000,000 umec.
- Every REST and EVM request needs a `User-Agent` header, or ME's gateway answers 403.
- Fees: at least 10000umec per transaction.
- "Not found" for an ME ID is `codespace: did, code: 111`. Any other error is a real error, not "no ME ID".
- **Sub-accounts:** an ME ID's main address must be a Cosmos-key wallet. The sub-account is the Ethereum address of the same private key, and only it can send EVM transactions. Pass `main` when attesting a 0x sub-account. A wallet that is neither main nor sub-account is refused `NOT_LINKED`. Proven on testnet: `evidence/second-wallet-dec12.md`.
- Telegram: a bot can post only in groups it is in, and can DM only people who started it (a join request opens a 5-minute window). Keep to about 30 messages a second overall and 20 a minute per group; `telegramSink` already does this.

## Secrets (set as Worker secrets, never in the repo)

`TELEGRAM_BOT_TOKEN` (from BotFather), `TELEGRAM_WEBHOOK_SECRET` (checked against the
`X-Telegram-Bot-Api-Secret-Token` header), and the D1 binding. The bot needs no wallet key: the
attesters sign, and the relayer pays for registry submissions.

## Done when (from the PRD)

- A real gated test group: a verified account is approved, an unverified one is declined with a reason,
  and a second Telegram account with the same ME ID is declined.
- `/meid`, `/doctor` and `/tx` answer in chat. `/link` pairs with the CLI, and `shipyard notify` arrives.
- Record the run in `evidence/` like the other runs, with the group, the accounts used and the results.
