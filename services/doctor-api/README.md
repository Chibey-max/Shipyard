# Shipyard Doctor API

The service behind Doctor on the website, `shipyard doctor`, the MCP `doctor` tool and the bot
(DOC-02, DOC-04, DOC-05, DOC-07).

```
POST /diagnose   { mode?: "error" | "tx" | "code", error?, tx?, code?, source? }
GET  /health     index size, build time, AI on or off, today's budget
```

## How it answers

1. **Rules first.** Doctor's 21 rules (`@shipyard-me/doctor`) answer known ME traps instantly, with no
   AI cost. A transaction hash is read from ME testnet and its log is checked against the rules.
2. **Search.** If no rule matches, the error is searched in a full-text index of ME's own code and
   docs: me-hub, ME's ethermint fork, me-docs, the JS and Python SDKs, openroll, and Shipyard's
   casebook (`docs/findings.md`). Generated protobuf clients are left out.
3. **Not sure beats wrong.** If the best passages share too little with the error, Doctor answers
   "unknown" and spends no AI budget.
4. **Cited AI answer.** Otherwise Groq (`openai/gpt-oss-120b`, then the next model the key can use) gets
   the error, live chain facts (the transaction or ME ID the error names) and the passages, and may
   answer only from them. An answer that cites no passage is dropped as "unknown". Each source is a
   GitHub link to the exact lines.

The response is the website's shape (`state`, `diagnosis`, `facts`, `steps`, `via`) plus the flat
`known`, `rule`, `cause`, `fix`, `sources` fields that shipyard-mcp 0.1.x and the eval script read.

## Free tier (DOC-05)

- At most 30 AI requests a minute, 1,000 a day and 200,000 tokens a day, reset at midnight UTC.
- Rule answers and repeated errors never count: answers are cached for 7 days by an error
  fingerprint that ignores hashes, addresses and numbers.
- Each IP may send 10 requests a minute.
- Over any limit the API answers `429 { "state": "busy" }`.

Logs hold the outcome of each request, never the pasted error or code.

## Run it

```bash
pnpm --filter @shipyard-me/doctor-api build-index   # about 3 minutes, writes data/index.sqlite (about 23 MB)
GROQ_API_KEY=... pnpm --filter @shipyard-me/doctor-api start   # port 8790; without the key, rules and search only
```

Needs Node 22.13 or newer, for its built-in SQLite with FTS5. There is no database to host.

## Deploy on Render (free)

New Web Service from this repo:

| Setting | Value |
| --- | --- |
| Name | `shipyard-doctor` |
| Runtime | Node |
| Build command | `corepack enable && pnpm install --frozen-lockfile && pnpm --filter @shipyard-me/doctor-api build-index` |
| Start command | `pnpm --filter @shipyard-me/doctor-api start` |
| Health check path | `/health` |
| Environment | `NODE_VERSION=22`, `GROQ_API_KEY` (from console.groq.com, free) |

The nightly `doctor-index` workflow rebuilds the index and, when the `RENDER_DOCTOR_DEPLOY_HOOK`
secret holds the service's deploy hook URL, redeploys it so the live index is never more than a day old.

Point the website at it with `DOCTOR_API_URL`, and the CLI and MCP server with `SHIPYARD_DOCTOR_URL`.

## Test

`pnpm --filter @shipyard-me/doctor-api test` covers the tar reader, the index build, search, the
answer pipeline with a fake model, the budget and every API state.
