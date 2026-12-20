# @shipyard-me/cli

The `shipyard` command for ME Network: chain commands (CLI-03 to CLI-05), Doctor (CLI-06) and the
shell around them: help, a config file and colour (CLI-08). `create-me-dapp` starts a project.

Start a project with `npx create-me-dapp my-app`, then run these commands from inside it.

## Install

```
npx @shipyard-me/cli meid me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl   # no install needed
npm i -g @shipyard-me/cli && shipyard --version                       # or install the shipyard command
```

Use the full name: plain `npx shipyard` is an unrelated package. Needs Node 22.

If `shipyard` is then "command not found", or `npm i -g` fails with `EACCES`, npm's global folder
belongs to root or is not on your PATH. Do not use sudo. Either keep using `npx @shipyard-me/cli`, use a
Node from nvm, or install into a folder you own:

```
npm i -g @shipyard-me/cli --prefix ~/.local
export PATH="$HOME/.local/bin:$PATH"     # add this line to ~/.zshrc or ~/.bashrc
```

`npm prefix -g` shows where global commands go. More problems and their fixes:
[Troubleshooting](https://shipyard-me.vercel.app/docs/troubleshooting).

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
| `shipyard doctor [folder \| "<error>" \| --tx <hash>]` | ME traps in a project, or the cause and fix of an error or failed transaction. |
| `shipyard config [list \| get \| set \| unset \| path]` | Defaults for network, signers, relayer, doctorUrl and color. |
| `shipyard verify [--offline] [--save]` | Re-checks every deployment, proof and template Shipyard cites (59 claims) on ME testnet. `--offline` checks the saved snapshot. |

Add `--json` to any command for machine output. `--network mainnet` works for reads only.
`shipyard help <command>` explains each command; `--version` prints the version.

## Verify

```
npx @shipyard-me/cli verify            # live, against ME testnet
npx @shipyard-me/cli verify --offline  # the same claims against the saved snapshot, no network
```

The claims are [`evidence/claims.json`](../../evidence/claims.json): every contract address,
transaction hash and expected answer Shipyard's records cite, from the registry's 2 of 3 threshold
to a refused second vote and the Rust kit's sub-account check. Each claim is read from the chain and
compared; any mismatch exits 1. `--save` rewrites
[`evidence/verify-snapshot.json`](../../evidence/verify-snapshot.json) after a live run that fully
passes. Both files ship inside the npm package.

## Doctor

```
shipyard doctor                                   # scan this project for ME traps
shipyard doctor "Stargate queries are disabled"   # cause, fix steps, evidence, sources
shipyard doctor --tx 766EFD5F...F49B              # why a transaction failed
```

The 21 rules answer known ME traps instantly and offline. An error no rule knows goes to the Doctor
API (`SHIPYARD_DOCTOR_URL`, or the hosted one), which searches ME's own code and docs and answers only
with cited sources, the same answer the website gives. Doctor says it is not sure rather than guess.
`--offline` keeps it to the rules. When any other command fails in a terminal, the CLI offers to ask
Doctor about the error.

## Config and colour

```
shipyard config set signers https://a.example,https://b.example,https://c.example
shipyard config set doctorUrl https://doctor.example
shipyard config            # every setting and where it comes from
```

The file lives at `~/.config/shipyard/config.json` (`%APPDATA%\shipyard\config.json` on Windows, or
`SHIPYARD_CONFIG`). Flags beat environment variables, which beat the file. Keys and mnemonics are never
stored there; they stay in `SHIPYARD_EVM_KEY` and `SHIPYARD_MNEMONIC`.

Colour is on in a terminal and off in CI, with `NO_COLOR`, `TERM=dumb`, `--no-color`, `--json` or
`shipyard config set color never`. `FORCE_COLOR=1` or `color always` turns it on.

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
