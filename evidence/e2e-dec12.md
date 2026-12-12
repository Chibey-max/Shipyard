# End-to-end check, Dec 12, 2026

Everything except the website, checked from the published packages and the live services.

## Live services

| Piece | Check | Result |
| --- | --- | --- |
| Doctor API (Render) | `/health`, 4 Groq accounts, index built 07:44 UTC | ok |
| Doctor API | 40-error AI test, 15 s apart | **38 of 40** (32 answered right, 6 declined right) |
| Doctor API | Cosmos deploy tx `AABA35F4...` in tx mode | `tx_ok`, block 5,743,861 |
| Attester, Render | `/health?deep=1` (reads ME Hub) and `/challenge` | ok, relayer set |
| Attester, Cloudflare | `/health?deep=1` | ok |
| Attester, Vercel | `/health?deep=1` | ok |

The 2 Doctor misses were "not sure" answers, not wrong ones. One answered right on a rerun; the
other came back "busy" because the two older Groq accounts had used their day.

## Published packages (fresh `npm install`)

| Package | Check | Result |
| --- | --- | --- |
| `@shipyard-me/cli` 0.1.2 | `convert`, `doctor` against the live API | ok |
| `shipyard-mcp` 0.1.2 | stdio handshake, 12 tools, `convert_address`, `doctor` | ok |
| `create-me-dapp` 0.1.0 | `poll` (Solidity) then `forge test` | 11 of 11 pass |
| `create-me-dapp` 0.1.0 | `escrow` (Rust) then `cargo test` | 10 of 10 pass |

## Repository tests (run locally; GitHub Actions minutes are used up until Jan 1)

- TypeScript: 8 packages, 314 tests pass, typecheck clean.
- Rust: all crates pass.
- Solidity: 79 of 79 pass.

## Found and fixed

- **EVM transaction hashes were "not found".** `shipyard tx`, MCP `get_tx` and Doctor's tx mode
  looked hashes up as Cosmos hashes only. A MetaMask hash is a different hash for the same
  transaction. SDK 0.1.2 now maps it through the `ethereum_tx.ethereumTxHash` event. It also reads
  an EVM transaction that reverted as failed: Ethermint keeps the Cosmos code at 0 and puts the VM
  error in the `ethereumTxFailed` attribute (`x/evm/keeper/msg_server.go` in ME's ethermint fork).
  Needs `@shipyard-me/sdk` 0.1.2, `@shipyard-me/doctor` 0.1.3, `@shipyard-me/cli` 0.1.3 and
  `shipyard-mcp` 0.1.3 published.

## Not checked from this machine

ME's load balancer answered 403 to every request from this machine's IP address (including the
explorer website) from about 07:45 UTC, while Render and the attesters read the chain normally.
The CLI's `balance`, `meid` and `tx`, and new testnet writes, wait for that block to lift. The
Dec 11 records in `testnet-run-dec11.md` and `testnet-deploys.md` cover the write paths.

## Follow-up, 08:10 UTC

- Published: `@shipyard-me/sdk` 0.1.2, `@shipyard-me/doctor` 0.1.3, `@shipyard-me/cli` 0.1.3,
  `shipyard-mcp` 0.1.3. A fresh install pulls SDK 0.1.2 with the EVM hash fix.
- Live Doctor, tx mode, MetaMask hash `0x58722905...ac28`: read as Cosmos tx `E1F171F4...A94E`,
  block 5,742,663, success. Before the fix this was "not found".
- **Found:** on Node 18 (what Ubuntu's own package installs) the CLI and MCP server crashed with
  `ERR_REQUIRE_ESM` from CosmJS. They now stop with "needs Node 22 or newer" and declare
  `engines: node >=22`. Needs `@shipyard-me/cli` 0.1.4 and `shipyard-mcp` 0.1.4 published.
- ME's load balancer (AWS, Singapore) still answered 403 to this machine's IP address.

## Follow-up, 12:00 UTC: CLI and MCP against live testnet

On a different network (phone hotspot), ME's endpoints answered normally, so the 403 was tied to
the earlier IP address. Everything below ran from a fresh `npm install` of `@shipyard-me/cli`
0.1.4 and `shipyard-mcp` 0.1.4 on Node 22.

| Check | Result |
|---|---|
| `shipyard balance me13uvj...xtxav` | 1.98998617 MEC (198998617 umec) |
| `shipyard balance 0x8F19...89c1` (same account) | same balance |
| `shipyard convert me13uvj...xtxav` | `0x8F1928F2a7fc0Db0951AB269DA92B87D74e289c1` |
| `shipyard meid me1q30g...hzl` | L2 Advanced, active |
| `shipyard meid me15vpu...jyw` (and its 0x form) | L1 Real person, active |
| `shipyard meid me13uvj...xtxav` | No ME ID, level 0 |
| `shipyard tx E1F171F4...A94E` (Cosmos hash) | Success, block 5,742,663, MsgEthereumTx |
| `shipyard tx 0x58722905...ac28` (MetaMask hash) | Same transaction, resolved to the Cosmos hash |
| `shipyard tx AABA35F4...F406` (CosmWasm instantiate) | Success, block 5,743,861 |
| `shipyard tx` with an unknown hash | "not found", exit 1 |
| `shipyard doctor --tx` with both hash kinds | Transaction read, success |
| `shipyard doctor "account sequence mismatch..."` | Answered by `openai/gpt-oss-120b`, cites the casebook and `x/auth/ante/sigverify.go` |
| `shipyard doctor` in `contracts/solidity` | No ME traps (21 rules) |
| MCP: 12 tools; `me_id_lookup`, `get_balance`, `get_tx` (both hash kinds), `chain_query`, `list_templates`, `doctor` | All answered correctly |
| Attesters (Render, Cloudflare, Vercel) `/health?deep=1` | ok, hub ok |

### Found and fixed

- **A bare hash pasted into `shipyard doctor` got "not sure".** The hash was treated as an error
  message. Doctor now reads the transaction when the whole input is a 64 hex hash, with or
  without 0x. This is in `@shipyard-me/doctor` 0.1.4 and in the Doctor API.
- **Doctor put a REST path on the RPC port.** The staking answer said `curl
  https://beta-hub-26657.../metaearth/...`, which is the RPC port. REST paths are served on 1317.
  The casebook now gives full 1317 URLs, the prompt says which port serves what, and the API
  rewrites any REST path on 26657 to 1317.
- **`shipyard attest` needed three URLs before it would run.** On testnet it now uses Shipyard's
  three live attesters by default, Render first because it also relays. A `--transfer` attest
  with no settings got its challenge from them. `SHIPYARD_SIGNERS` still overrides.

Packed for publishing: `@shipyard-me/doctor` 0.1.4, `@shipyard-me/cli` 0.1.5, `shipyard-mcp`
0.1.5. A packed install read both hash kinds with `shipyard doctor <hash> --offline`.
All TypeScript tests pass (316, plus 12 skipped live tests), typecheck clean.

## Follow-up, 13:45 UTC: published 0.1.5 and the live Doctor

- Published: `@shipyard-me/doctor` 0.1.4, `@shipyard-me/cli` 0.1.5, `shipyard-mcp` 0.1.5. A fresh
  install resolves them together; the MCP server reports 0.1.5 and its `doctor` tool reads a bare
  MetaMask hash as a transaction.
- Live Doctor (index built 12:19 UTC): a bare EVM hash and a bare Cosmos hash both come back as
  `tx_ok` with the block and gas.
- **Found:** for `fixed deposit config status inactive` the model still invented steps
  (`med tx staking fixed-deposit`, a `kycRegionId` field, `--fees 2000umec`) and told the user to
  switch region, which ME does not allow. The grounding check removed the invented steps, which
  left a thin answer. Now, when steps are removed and the model cited a casebook entry, Doctor
  gives that entry's own fix steps.
- Local eval with the rebuilt index: 40 of 40 (34 answered right, 6 declined right).

## Follow-up, 14:10 UTC: live Doctor after the casebook fallback

- Live (build 12:55 UTC): `fixed deposit config status inactive` now answers with the casebook's
  steps (`med tx staking deposit-fixed ... --fees 10000umec`, the region comes from the ME ID).
  A bare MetaMask hash reads as `tx_ok`; `account sequence mismatch` uses 26657 only for
  `--node` and 1317 for REST; a Postgres error is declined.
- **Found:** one `EnforcedPause()` answer came back as six pieces of one step. The model wrote
  unescaped quotes inside a step and the reply still parsed as JSON. Doctor now rejoins a piece
  onto an unfinished step before it. Local eval after the fix: 40 of 40.

## Follow-up, 14:40 UTC: live Doctor on build 13:13 UTC

- `EnforcedPause()` now comes back as three whole steps. The staking answer, a bare MetaMask hash
  and the React decline are as before.
- **Found:** `Error parsing into type escrow::msg::ExecuteMsg: unknown variant \`relase\`` was
  declined: the casebook entry for it shares three terms, and one passage needed five to count.
  A casebook entry now counts at three. With "expected one of ..." added it answered, but
  suggested `shipyard compile --schema`, a flag the CLI does not have. Fix steps are now dropped
  when a shipyard command carries a flag the CLI does not parse.
- Local eval with the short variant error added: 41 of 41 (35 answered right, 6 declined right).
