# create-me-dapp

Start an ME Network project that works on the first run: a Solidity or Rust contract with ME ID
already wired in, its tests, pinned toolchains and ME testnet settings (CLI-02).

```bash
npx create-me-dapp my-dao
```

It asks for a language and a template. Pass flags to skip the questions:

```bash
npx create-me-dapp my-dao --template poll
npx create-me-dapp my-club --template membership --lang rust --yes
```

| Option | |
| --- | --- |
| `-t, --template <id>` | `membership`, `poll`, `escrow`, `savings-circle` |
| `-l, --lang <language>` | `solidity` or `rust` |
| `-n, --network <name>` | `testnet`, the only one. `mainnet` is refused. |
| `-y, --yes` | No questions: defaults for anything not given (`membership` in Rust) |
| `--list` | The templates |

Without a terminal (CI, an AI agent), pass `--template` and `--lang`, or `--yes`. shipyard-mcp's
`scaffold_project` tool runs `create-me-dapp <name> --template <id> --lang <lang> --network testnet --yes`.

## Templates

| Template | Languages | What it shows |
| --- | --- | --- |
| `membership` (TPL-01) | Rust, Solidity | Only verified people join; one ME ID, one seat |
| `poll` (TPL-02) | Solidity | Each ME ID votes once, however many wallets it has |
| `escrow` (TPL-03) | Rust | Payment held until release or refund; both sides need an ME ID |
| `savings-circle` (TPL-04) | Rust | Members take turns receiving the pot; a fixed-deposit bond backs each seat |

## What a project gets

**Solidity:** the contract in `src/`, the ME ID Kit in `src/me-id/`, its Foundry tests, a
`foundry.toml` for Solidity 0.8.24 on EVM Paris (ME testnet rejects PUSH0) with the `me_testnet`
RPC, and the files of forge-std and OpenZeppelin it imports in `lib/` with their licenses. `forge test`
runs with nothing else to install.

**Rust:** the contract crate at the root, named after the project, and the `shipyard-me-id` kit in
`vendor/shipyard-me-id`. `rust-toolchain.toml` pins Rust 1.78 with `wasm32-unknown-unknown`;
`Cargo.lock` keeps `zeroize` 1.8.1 and `base64ct` 1.6.0; the release profile strips debug info to
stay under ME's 800 KB upload limit; `cargo wasm` builds the contract.

**Both:** a README with the deploy steps and the ME rules the project follows, a `.env.example` with
the testnet endpoints, chain IDs and the `MeIdRegistry` address, and a `.gitignore` that keeps `.env` out.

## Development

The templates are read from the repo's `contracts/` folder, so a project always matches the
contracts Dave ships. Before publishing, `pnpm prepack` compiles `dist/` and copies the needed
sources into `templates/`; the published package has no runtime dependencies.

```bash
pnpm --filter create-me-dapp test     # also builds and tests the Solidity projects when forge is installed
node packages/create-me-dapp/bin/create-me-dapp.mjs my-dao --template poll   # from the repo, no build step
```

CI (`.github/workflows/create-me-dapp.yml`) generates every template with the real bin, outside the
repo, then runs `forge fmt`, `forge build` and `forge test`, or `cargo fmt`, `clippy`, `cargo test --locked`
and the wasm build with `wasm-opt -Oz --signext-lowering`, the 800 KB check and the float check.
