# Contributing to Shipyard

Thanks for helping. Shipyard is built for ME Network testnet; every change has to keep that true.

## Setup

- Node 22 and pnpm 9: `pnpm install`
- Rust 1.78 with `wasm32-unknown-unknown` (pinned in `rust-toolchain.toml`)
- Foundry, for `contracts/solidity`

```bash
pnpm test && pnpm typecheck     # TypeScript packages
cargo test                      # Rust kit and templates
pnpm test:sol                   # Solidity
pnpm --filter @shipyard-me/doctor eval
```

Live checks against ME testnet are opt-in: see "Testnet checks" in the README.

## Rules

- Everything runs on ME testnet. Mocks are for tests only. Never touch mainnet funds.
- MEC has 8 decimals. Only an active ME ID counts as verified; `did` code 111 means "no ME ID",
  and every other error stays an error.
- Rust stays on 1.78 and cosmwasm-std 1.5. `zeroize` 1.8.1 and `base64ct` 1.6.0 stay pinned in `Cargo.lock`.
- Solidity targets `paris`: ME's EVM rejects PUSH0.
- Something new about how ME behaves goes in `docs/findings.md` with how it was checked.
- No em dashes in user-facing copy, docs or commit messages.

## Branches, commits and pull requests

- `main` stays green. Work on a branch and open a pull request; the other maintainer reviews.
- One file per commit, with a conventional message: `feat(scope): ...`, `fix`, `test`, `docs`, `chore`, `ci`.
- Name the requirement IDs a pull request covers (for example `SOL-02`, `DOC-06`) from
  `docs/product-requirements.md`.
- New behaviour comes with tests. A new Doctor rule comes with a case in `packages/doctor/test/cases.json`.
