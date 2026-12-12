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
