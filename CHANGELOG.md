# Changelog

All notable changes to Shipyard. Versions follow [Semantic Versioning](https://semver.org).

## [Unreleased]

### Added

- `shipyard-me-id` crate: `me_id`, `require_me_id`, `require_me_id_via_main`, `fixed_deposit`,
  `require_bond`, `region`, and `MockMeQuerier` for tests (RUST-01 to RUST-07).
- `me-id-example` contract: every Rust kit call as a read-only query, plus `Verify` (RUST-08).
- ME ID Kit for Solidity: `MeIdAttestation`, `MeIdRegistry` (2 of 3 attesters, revoke, rotation),
  `MeIdGated` with `onlyMeId`, `withMeId` and `oneHumanOneSeat` (SOL-01 to SOL-05).
- Templates: ME ID membership (Rust and Solidity), one-human-one-vote poll (Solidity), escrow (Rust),
  savings circle with a fixed-deposit bond (Rust) (TPL-01 to TPL-04).
- Attester service with MetaMask, Keplr and ME Pass transfer proofs, relayer, rate limits and
  `/health` (ATT-01 to ATT-05).
- `@shipyard-me/sdk`: REST, RPC and EVM clients, ME ID reads, address and MEC conversion, attest client (CLI-01).
- `shipyard` CLI chain commands: meid, balance, tx, convert, compile, test, deploy, attest (CLI-03 to CLI-05).
- `shipyard-mcp` with 12 tools and deploy refusals (MCP-01, MCP-02, MCP-04).
- Doctor: 21 rules, read-only chain tools, a 30-case ME error test set and eval (DOC-01, DOC-03, DOC-06).

### Fixed

- Point the CLI, MCP server and Doctor client at the always-on hosts: signers on Vercel (also the relayer),
  Netlify and Cloudflare, and the Doctor API on Vercel. Render's free plan slept and ran out of hours
  (CLI 0.1.8, MCP 0.1.6, Doctor 0.1.5).
- Send a User-Agent to ME's public gateways, which answer 403 without one.
- The attester's transfer search uses `transfer.sender`; ME testnet returns nothing for
  `transfer.recipient` with `message.sender`.
- Explorer links use the explorer's real routes (`/en-US/transactions/<hash>`, `/en-US/accountDetails/<me1>`).
  The explorer moved from `en_US` to `en-US` on Dec 11; the SDK, CLI, MCP server and Doctor 0.1.1 link the new form.
- Release wasm is stripped of debug info, which took contracts from about 1.6 MB to about 230 KB,
  under ME's 800 KB upload limit.
- SDK reads get 15 seconds and one retry on ME's slow gateways.
- `shipyard-me-id` no longer links float code: ME's runtime rejected every contract built on it
  ("Float operator detected"). CI now fails on any float instruction.
- `shipyard deploy` pays at least ME's 10,000 umec fee floor, and links EVM deploys by the Cosmos
  transaction that carried them.
