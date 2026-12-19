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
2. **Search.** If no rule matches, the error is searched in a full-text index of:
   - ME's own code and docs: me-hub, ME's ethermint fork, me-docs, the JS and Python SDKs, openroll.
   - The upstream code ME runs, at the versions in me-hub's go.mod: ME's Cosmos SDK 0.47 fork, wasmd
     0.43, CosmWasm 1.5, go-ethereum 1.10.26, and OpenZeppelin Contracts 4.9 and 5.0. Only the files
     that raise errors (error registries, ante handlers, the tx pool, CLI commands, the contracts).
   - Shipyard's own docs: the casebook (`docs/doctor-casebook.md`, 32 common errors with verified
     ME fixes), `docs/findings.md` and the package READMEs.

   The best casebook entry is always passed first, and a Solidity error selector (`0xd93c0665`)
   counts as a strong match. Generated protobuf clients are left out.
3. **Not sure beats wrong.** If the best passages share too little with the error, Doctor answers
   "unknown" and spends no AI budget.
4. **Cited AI answer.** Otherwise Groq (`openai/gpt-oss-120b`, then the next model the key can use) gets
   the error, live chain facts (the transaction or ME ID the error names) and the passages. It must
   find the passage that raises the error, explain the cause for this case and give fix steps that
   work on ME testnet. Every ME-specific fact must come from the passages.
5. **Checked before it is shown.** An answer that cites no passage is dropped as "unknown". A fix
   step is removed if it names a `shipyard` command that does not exist, a `med` command no indexed
   CLI source defines, or a URL that is neither an ME endpoint nor in the cited text. The evidence
   line is kept only if it really is in a cited source. Each source is a GitHub link to the exact lines.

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

## Deploy on Vercel (free, does not sleep)

Live at `https://shipyard-doctor.vercel.app`. It is a prebuilt deployment: the index and the bundle are
built on your machine and uploaded as one Vercel function, so Vercel runs no build.

```bash
cd services/doctor-api
pnpm build-index                       # writes data/index.sqlite
bash scripts/vercel-prebuild.sh        # bundles src/vercel.ts and the index into .vercel/output
npx vercel link --project shipyard-doctor
npx vercel deploy --prebuilt --prod
```

Set `GROQ_API_KEY` (from console.groq.com, free), and optionally `GROQ_API_KEY_1` to `GROQ_API_KEY_9`, in the
Vercel project's environment. The function copies the index to `/tmp` on a cold start, so the answer cache
can write there.

Each Groq account gets about 200,000 tokens a day per model, roughly 40 AI answers. Extra keys add
capacity only when they come from different Groq accounts, since Groq counts limits per account. With
several keys, Doctor tries the best model on every key before it falls back to a smaller model, and a
key that hits a limit rests for as long as Groq's `retry-after` says.

The nightly `doctor-index` workflow rebuilds the index and, when the `VERCEL_TOKEN`, `VERCEL_ORG_ID` and
`VERCEL_DOCTOR_PROJECT_ID` secrets are set, redeploys it so the live index is never more than a day old.

Point the website at it with `DOCTOR_API_URL`, and the CLI and MCP server with `SHIPYARD_DOCTOR_URL`.

## Test

`pnpm --filter @shipyard-me/doctor-api test` covers the tar reader, the index build, search, the
answer pipeline with a fake model, the grounding checks, the budget and every API state.

## AI eval

`eval/ai-cases.json` holds 40 errors no rule covers: 34 that ME's code explains (Cosmos SDK, EVM,
OpenZeppelin and CosmWasm errors, one ME module error) and 6 it does not (React, Next.js, Python,
Postgres, Docker). An answer passes when its cause and fix name the right things and it cites the
right source; a decline case passes only when Doctor says it is not sure.

```bash
pnpm --filter @shipyard-me/doctor-api eval-ai --retrieval          # search only, no key
pnpm --filter @shipyard-me/doctor-api eval-ai --api <doctor url>   # a running service
GROQ_API_KEY=... pnpm --filter @shipyard-me/doctor-api eval-ai     # this checkout, no cache
```
