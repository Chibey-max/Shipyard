# @shipyard-me/cli

The `shipyard` chain commands for ME Network (CLI-03, CLI-04, CLI-05). Patrick's CLI shell
(help, config, `login`, `notify`, `doctor`) and the `create-me-dapp` scaffolder wrap these.

Start a project with `npx create-me-dapp my-app`, then run these commands from inside it.

## Commands

| Command | What it does |
| --- | --- |
| `shipyard meid <address>` | ME ID level and status. Only an ACTIVE ME ID counts. Takes me1 or 0x. |
| `shipyard balance <address>` | Balance in MEC (8 decimals, 1 MEC = 100,000,000 umec). |
| `shipyard tx <hash>` | Result, gas and explorer link. Exits 1 on a failed tx and suggests `shipyard doctor`. |
| `shipyard convert <address>` | me1 to 0x and back (same 20 bytes). |
| `shipyard compile` | `forge build`, or `cargo build --release --target wasm32-unknown-unknown` then `wasm-opt -Oz --signext-lowering` into `artifacts/`. |
| `shipyard test` | `forge test` or `cargo test`. |
| `shipyard deploy` | Testnet only. Runs tests, compiles, asks to confirm, deploys, appends to `deployments.json`. |
| `shipyard attest <address>` | Gets a 2-of-3 ME ID attestation for `MeIdRegistry`, optionally relays it. |

Add `--json` to any command for machine output. `--network mainnet` works for reads only.

## Deploy

- Solidity: `SHIPYARD_EVM_KEY=0x... shipyard deploy --contract MyContract --args '["0x..", 2]'`
- CosmWasm: `SHIPYARD_MNEMONIC="..." shipyard deploy --args '{"min_level":"one"}'`

Refusals, each with a code in `--json` output:

| Code | When |
| --- | --- |
| `REFUSED_MAINNET` | `--network mainnet`. Shipyard never deploys to mainnet. |
| `REFUSED_TESTS_FAILED` | The project's tests fail. Nothing is compiled or sent. |
| `REFUSED_NO_CONFIRM` | No terminal to ask and no `--yes`. |
| `REFUSED_CHAIN` | The RPC is not ME testnet (EVM chain 400, Cosmos `mechain_400-1`). |

Use a throwaway testnet key. Get testnet MEC from the faucet.

## Attest

```
SHIPYARD_EVM_KEY=0x... shipyard attest 0xYourAddress --min-level 1 --relay
```

On testnet it asks Shipyard's three live attesters (Render, Cloudflare, Vercel); Render also relays.
Set `SHIPYARD_SIGNERS` (three URLs, comma separated) to use your own.

- 0x address: signed with `personal_sign` using `SHIPYARD_EVM_KEY`.
- me1 address: signed with ADR-36 (`signArbitrary`) using `SHIPYARD_MNEMONIC`.
- `--transfer`: prove the wallet with a tiny MEC transfer (ME Pass users). The CLI prints the
  amount and memo, then waits up to 10 minutes.
- `--subject 0x..`: the EVM account to attest when the wallet that proves ownership is me1.
- `--main me1..`: the main account when the address is a linked sub-account.

## Tests

`pnpm --filter @shipyard-me/cli test`. The Solidity deploy test needs Anvil (`ANVIL_BIN`) and
`forge build` in `contracts/solidity`; it is skipped locally without them and required in CI.
