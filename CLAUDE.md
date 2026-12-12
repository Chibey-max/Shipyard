# Shipyard

The developer toolkit for ME Network, built by Dave (Chibey-max) and Patrick for the
MetaEarth Hackathon 2026: HARBOR, Developer Tools and Infrastructure track.

Build window Dec 7 to Dec 17, 2026. Freeze Dec 17. Submit Dec 20 (deadline Dec 21, 4:59 PM Lagos / 15:59 UTC).

## Source of truth

Read these before working on a part. They are markdown exports of the team's docs.

- `docs/product-requirements.md`: the PRD. Who builds what, requirement IDs (RUST-01, SOL-02, ...),
  "done when" tests, the day-by-day plan, scope and cut order. Every PR names its requirement IDs.
- `docs/project-spec.md`: technical detail, network constants, toolchain pins, security checklist.
- `docs/design-brief.md`: every website page, component, state and the visual system.
- `docs/findings.md`: facts verified against ME's source code that correct or refine the docs. Wins over the docs.

## Hard rules

- Everything runs on ME testnet with no mocked parts in the product. Mocks are for tests only.
- Zero cost: free tiers and testnet MEC only. Never add a paid service. Never touch mainnet funds.
- MEC has 8 decimals (1 MEC = 100,000,000 umec), not 18.
- Rust: 1.78, cosmwasm-std 1.5.x, wasm32-unknown-unknown, `wasm-opt -Oz --signext-lowering`.
  `zeroize` 1.8.1 and `base64ct` 1.6.0 stay pinned in Cargo.lock. No dependency may need Rust newer than 1.78.
- Only an ACTIVE ME ID counts as verified. "Not found" is `codespace: did, code: 111`; any other error is an error.
- No em dashes in any user-facing copy, docs or commit messages.
- `main` stays green. Work on branches, open PRs, the other teammate reviews.

## Commits

- One commit per file. Never bundle several files into one commit.
- Conventional messages: `feat(scope): ...`, `fix`, `test`, `docs`, `chore`, `ci`.
- Never add Claude or any other agent as co-author, and no "Generated with" lines in commits or PRs.
- Commit as Chibey-max <Chibey-max@users.noreply.github.com>.

## Ownership

Dave: Rust kit, Solidity kit, attester, SDK, MCP server, CLI chain commands, Doctor rules and test set, contract templates, CI.
Patrick: Telegram bot and Signals, website build, `create-me-dapp` scaffolder and CLI shell, Doctor index and answer service, hosting.

## Layout

- `contracts/cosmwasm/me-id`: `shipyard-me-id` crate (ME ID Kit for Rust)
- `contracts/cosmwasm/me-gated-membership`: TPL-01 Rust template
- `contracts/solidity`: ME ID Kit for Solidity (Foundry) [planned]
- `packages/*`: sdk, cli, mcp, doctor (pnpm workspace) [planned]
- `services/*`: attester, bot, doctor API [planned]
- `apps/web`: Next.js website [planned]
- `scripts/day1-checks.mjs`: run locally; the cloud build machine cannot reach ME testnet
- `evidence/`: ME run records for the submission

## Commands

- `cargo test` (all Rust), `cargo wasm` (release wasm build), `node scripts/day1-checks.mjs <me1addr>`
- In environments without Rust 1.78 installed: `RUSTUP_TOOLCHAIN=stable cargo test`
