# Doctor live run, Dec 11, 2026

The Doctor API on Render, tested with the AI eval (`services/doctor-api/eval/ai-cases.json`): 40
errors that no Doctor rule was written for. 34 should be answered with the right cause, a usable fix
and a real source; 6 are not ME errors (React, Next.js, TypeScript, Python, Postgres, Docker) and
should come back as "not sure". The rules eval (DOC-06) scored 30 of 30 against the same API earlier
the same day.

- Service: https://shipyard-doctor.onrender.com (Render free plan, Frankfurt)
- Model: Groq `openai/gpt-oss-120b`, then `openai/gpt-oss-20b` (the key has no `llama-3.3-70b-versatile`)

## 1. Before: ME's own repositories only

Index of me-hub, ME's ethermint fork, me-docs, the JS and Python SDKs, openroll and
`docs/findings.md` (8,568 passages).

**7 of 40 passed (12 counting rule answers).** Common EVM, OpenZeppelin and CosmWasm errors were
declined or answered from passages that only shared words with the error. Examples:
`Pausable: paused` cited `ethermint/x/evm/types/errors_test.go` and told the developer to run
`med tx evm call`, a command that does not exist. A Docker port clash was answered from me-hub's
docker-compose file.

## 2. After: upstream code, casebook and checks (deploy `0be5c874`)

Changes:
- Index adds the upstream code ME runs at the versions in me-hub's go.mod (ME's Cosmos SDK 0.47
  fork, wasmd 0.43, CosmWasm 1.5, go-ethereum 1.10.26, OpenZeppelin 4.9 and 5.0), Shipyard's
  READMEs and a casebook of 32 common errors (`docs/doctor-casebook.md`). 10,502 passages,
  built in 93 seconds.
- The best casebook entry always goes to the model first. A Solidity error selector counts as a
  strong match.
- Fix steps with a `med` command that no indexed CLI source defines are removed. An evidence line
  is shown only if it is really in a cited source.

Search alone found the right passage (or a rule answered) for **40 of 40** cases.

Live, through the API: **35 of 40 passed**, 31 answered right and 4 declined right.

| Missed case | What happened | Follow-up |
| --- | --- | --- |
| `gw-403` (gateway 403 without User-Agent) | declined | Answered right in the local run below |
| `panic11` (Solidity panic 0x11) | declined | Answered right in the local run below |
| `fixed-term` | declined | The case was wrong: "fixed deposit term invalid" is not an error me-hub raises. Replaced with the real `fixed deposit config status inactive` (wstaking code 1128) |
| `postgres` | answered | The prompt now says database, framework, container and app errors are not ME errors |
| `docker` | answered | Same |

## 3. Local run after those fixes

`GROQ_API_KEY=... pnpm --filter @shipyard-me/doctor-api eval-ai`, 20 seconds between cases.

- **29 of the 31 answer cases that reached the model were answered right.** `gw-403`, `panic11`,
  `enforced-pause` (selector `0xd93c0665` only) and `ownable5` (selector `0x118cdaa7` only) all
  passed.
- Declined: `erc20-balance5` and `cw-marker`. Two declines, no wrong answers.
- `react-hydration` and `next-module` were declined correctly. The other 7 cases came back "busy":
  the day's Groq token limit ran out (below).

## 4. Finding: the free tier is limited by tokens, not requests

Groq's free tier gives each model **8,000 tokens a minute and 200,000 tokens a day**. Its 30
requests a minute never binds:

> Rate limit reached for model `openai/gpt-oss-120b` ... on tokens per day (TPD): Limit 200000

An answer used about 4,000 to 5,000 tokens. That is about 40 answers a day per model, and about two a
minute. What changed because of this:
- The prompt now carries about 9,000 characters of sources instead of 14,000.
- When the best model is rate limited for 20 seconds or less, Doctor waits instead of dropping to the
  smaller model.
- Rule answers and the 7-day cache still cost nothing. Most errors developers paste are repeats or
  known traps.

## 5. Dec 12: four Groq keys, and the last misses fixed

Doctor now reads `GROQ_API_KEY` and `GROQ_API_KEY_1` to `_9`. For each model, best first, it tries
every key before it falls back to a smaller model, and a key that hits a limit rests for as long as
Groq's `retry-after` says. The live service runs with four keys, each from its own Groq account:
`/health` shows a daily budget of 800,000 tokens and 4,000 requests.

Local run with four keys, 5 seconds between cases: **39 of 40**, no "busy" answers. The one miss was
`fixed-cfg-inactive`: the right me-hub file ranked too low.

Live run on the new deploy: **37 of 40**.

| Case | Live got | Fix |
| --- | --- | --- |
| `cw-size` | declined | Both live runs were going at once, so the best model was rate limited on every key and the smaller `gpt-oss-20b` declined. That decline was then cached for 7 days. Now only the best model's declines are cached |
| `postgres` | answered from a doc about ME ID email codes | Database, Docker, React and Python errors that name nothing on chain are now declined before the model is asked. This also saves tokens |
| `docker` | answered from me-docs' `docker-compose.yml` | Same |

Also fixed:
- **Casebook:** a new entry for the fixed deposit errors (codes 1113 to 1129), from me-hub's
  `x/wstaking/keeper/msg_server_fixed_deposit.go`. The module is registered as `staking`, so the
  codespace is `staking` and the commands are `med tx staking deposit-fixed` and `withdraw-fixed`.
  The live configs come from `GET /metaearth/wstaking/fixed_deposit_cfg`.
- **Step numbers:** the model's own "1." prefixes are stripped from fix steps, since the page
  numbers them.

Local run after these fixes: **39 of 40** (33 answered right, 6 declined right). The one miss,
`cw-size`, then passed 3 times out of 3 when run alone.
