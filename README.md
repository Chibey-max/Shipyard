# Shipyard

The developer toolkit for ME Network. Shipyard lets a contract check that a wallet belongs to a real,
verified person (an ME ID), and gives developers and AI agents the tools to build, test, deploy and
debug on ME testnet without falling into ME's traps.

Built by Dave (Chibey-max) and Patrick for the MetaEarth Hackathon 2026, HARBOR track (Developer
Tools and Infrastructure). Everything runs on ME testnet with testnet MEC; nothing here touches mainnet funds.

**Try it live: [shipyard-me.vercel.app](https://shipyard-me.vercel.app)**

| Page | What you can do there |
| --- | --- |
| [Verify](https://shipyard-me.vercel.app/verify) | Prove your ME ID with MetaMask, Keplr or ME Pass; 2 of 3 signers record it in the registry, free |
| [Vote](https://shipyard-me.vercel.app/vote) | The one-person-one-vote poll on testnet; a second wallet of the same person is turned away |
| [Check](https://shipyard-me.vercel.app/check) | Any wallet's ME ID, and what Rust and Solidity contracts see for it |
| [Doctor](https://shipyard-me.vercel.app/doctor) | Paste an ME error or a transaction hash; get the cause, the fix and sources |
| [Templates](https://shipyard-me.vercel.app/templates) | Four contracts, each live on testnet, with the command to start from it |
| [Signals](https://shipyard-me.vercel.app/signals) | Chain alerts and deploy reports in Telegram |
| [Docs](https://shipyard-me.vercel.app/docs) | Quickstart, every kit, the CLI, MCP, Doctor, the bot, network reference, troubleshooting |
| [Telegram bot](https://t.me/Shipyard_ME_bot) | ME ID gate for groups, developer commands, alerts |

## Try it in five minutes

You need Node 22 and nothing else: no wallet, no key, no MEC. Every command reads ME testnet live.

```bash
npx @shipyard-me/cli verify            # re-checks all 59 claims Shipyard makes, about a minute
npx @shipyard-me/cli meid me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl     # an active level 2 ME ID
npx @shipyard-me/cli convert me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl  # the same wallet as 0x
npx @shipyard-me/cli tx 8DE10B81725E8C41AB1DDB886F35224CB8F0A12C8FF75D58F9BF18A4F6E06894  # a second wallet refused a seat
npx @shipyard-me/cli doctor "Validation error: Invalid opcode 0xc0"   # cause and fix of an ME error
```

Use the full name `@shipyard-me/cli`: plain `npx shipyard` is an unrelated npm package.

To vote or attest you need a testnet wallet with a testnet ME ID: the
[faucet](https://www.mec.me/en-US/faucet)'s "Testnet ME ID" tab gives one, then use the
[Verify](https://shipyard-me.vercel.app/verify) and [Vote](https://shipyard-me.vercel.app/vote) pages.

### If something goes wrong

These are the problems we hit ourselves while recording the demo. Every one, and the ME traps
behind them, is on the [Troubleshooting page](https://shipyard-me.vercel.app/docs/troubleshooting).

| You see | Do this |
| --- | --- |
| `command not found: shipyard` after `npm i -g` | Use `npx @shipyard-me/cli ...`, or `npm i -g @shipyard-me/cli --prefix ~/.local` and add `~/.local/bin` to PATH. Do not use sudo. |
| `EACCES: permission denied` during `npm i -g` | Same fix: `--prefix ~/.local`, a Node from nvm, or `npx`. |
| `no key to sign with`, with the key in `.env` | The CLI reads the environment, not `.env`: run `set -a; . ./.env; set +a` first. Throwaway testnet keys only. |
| `fetch failed` on every command | Your network is dropping ME testnet's endpoints. Switch network (a phone hotspot worked for us) and retry. |
| `execution reverted` with no reason | ME returns no revert data on gas estimation. Rerun it as `cast call ... --from <wallet>` to see the error. |
| `NotVerified` for a wallet with an ME ID | The registry needs a proof for that exact 0x wallet: `shipyard attest 0x... --relay`, or the Verify page. |
| `AlreadyVoted` or `SeatTaken` | The contract working as designed: one vote per wallet, one seat per person. |
| A signer shows as down on the Verify page | Reload. A proof needs two of three, and `curl https://shipyard-attester.vercel.app/health` shows a signer is up. |

## What is in the repo

| Part | What it is | Where |
| --- | --- | --- |
| ME ID Kit for Rust | `shipyard-me-id` crate: ME ID, fixed deposit and region reads for CosmWasm | [`contracts/cosmwasm/me-id`](contracts/cosmwasm/me-id) |
| Example contract | `me-id-example`: every Rust kit call as a free query, plus a verify transaction | [`contracts/cosmwasm/me-id-example`](contracts/cosmwasm/me-id-example) |
| ME ID Kit for Solidity | `MeIdRegistry` (2 of 3 attesters) and the `MeIdGated` base contract | [`contracts/solidity`](contracts/solidity) |
| Attester | Reads ME IDs from ME Hub and signs EIP-712 attestations for the registry | [`services/attester`](services/attester) |
| SDK | `@shipyard-me/sdk`: chain client, ME ID reads, address and MEC conversion, attest client | [`packages/sdk`](packages/sdk) |
| CLI | `shipyard`: meid, balance, tx, convert, compile, test, deploy, attest | [`packages/cli`](packages/cli) |
| MCP server | `shipyard-mcp`: the same tools for Claude Code, Cursor and other agents | [`packages/mcp`](packages/mcp) |
| Doctor | 21 rules for ME-specific errors, read-only chain tools, a 30-case eval | [`packages/doctor`](packages/doctor) |
| Templates | ME ID membership, one-human-one-vote poll, escrow, savings circle | [`contracts`](contracts) |
| Scaffolder | `create-me-dapp`: a new project from any template | [`packages/create-me-dapp`](packages/create-me-dapp) |
| Telegram bot and Signals | ME ID group gate, developer commands, chain alerts, CLI reports | [`services/bot`](services/bot) |
| Hub relay | Read-only ME Hub proxy for the Cloudflare signer (ME refuses Cloudflare's network) | [`services/hub-relay`](services/hub-relay) |
| Website | Verify, vote, check, Doctor, templates, docs | [`apps/web`](apps/web) |

Published: [`shipyard-me-id`](https://crates.io/crates/shipyard-me-id) on crates.io;
[`@shipyard-me/cli`](https://www.npmjs.com/package/@shipyard-me/cli), [`@shipyard-me/sdk`](https://www.npmjs.com/package/@shipyard-me/sdk),
[`@shipyard-me/contracts`](https://www.npmjs.com/package/@shipyard-me/contracts), [`@shipyard-me/doctor`](https://www.npmjs.com/package/@shipyard-me/doctor),
[`shipyard-mcp`](https://www.npmjs.com/package/shipyard-mcp) and [`create-me-dapp`](https://www.npmjs.com/package/create-me-dapp) on npm.

How the parts fit: [`docs/architecture.md`](docs/architecture.md).

## ME Network facts you need

| | Testnet | Mainnet (read only) |
| --- | --- | --- |
| Cosmos chain ID | `mechain_400-1` | `me-chain` |
| EVM chain ID | `400` | |
| REST | `https://beta-hub-1317.explorer-testnet.me` | `http://118.175.0.247:11317` (not 1317: that port is another chain) |
| RPC | `https://beta-hub-26657.explorer-testnet.me` | `http://118.175.0.247:16657` |
| EVM RPC | `https://beta-hub-8545.explorer-testnet.me` | |
| Explorer | `https://www.explorer-testnet.me` | `https://explorer.mec.me` |
| Faucet | `https://www.mec.me/en-US/faucet` | |

- MEC has **8 decimals** in the bank module (1 MEC = 100,000,000 umec). The EVM reports 18.
- Addresses: `me1...` and `0x...` are the same 20 bytes in two encodings. Keys use coin type 118.
- Gas price: `0.02umec`, and every transaction pays at least 10,000 umec. Solidity must target `paris`: the EVM rejects PUSH0.
- CosmWasm: Rust 1.78, cosmwasm-std 1.5, then `wasm-opt -Oz --signext-lowering --strip-debug`. Uploads over 800 KB fail,
  and so does any wasm with a float instruction in it.
- Contracts can read only fixed deposits made with `MsgDoFixedDepositForSctPrompt`, not ordinary ones.
- Only an **active** ME ID counts. "No ME ID" is `codespace did, code 111`; any other error is an error.

The full list of what we checked against ME's source and the live testnet: [`docs/findings.md`](docs/findings.md).

## Quick start

Needs Node 22 and pnpm 9. For contracts: Rust 1.78 with `wasm32-unknown-unknown`, and Foundry.

```bash
git clone https://github.com/Chibey-max/Shipyard && cd Shipyard
pnpm install
pnpm test                 # every TypeScript package
cargo test                # Rust kit and templates
pnpm test:sol             # Solidity kit and poll template
node packages/cli/bin/shipyard.mjs meid me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl
```

Start a new project from a template with `npx create-me-dapp my-app` (Patrick's scaffolder).

## Install the libraries

**Rust (CosmWasm)**

```toml
[dependencies]
shipyard-me-id = "0.1"
```

```rust
use shipyard_me_id::{require_me_id, KycLevel};

require_me_id(&deps.querier, info.sender.as_str(), KycLevel::One)?; // only verified people pass
```

**Solidity**

```bash
npm install @shipyard-me/contracts
```

```solidity
import {MeIdGated} from "@shipyard-me/contracts/MeIdGated.sol";

contract Poll is MeIdGated {
    constructor(IMeIdRegistry registry) MeIdGated(registry) {}
    function vote(uint8 option) external onlyMeId(1) { oneHumanOneSeat(_callerDid()); }
}
```

**TypeScript**

```bash
npm install @shipyard-me/sdk
```

```ts
import { readMeId, meetsLevel } from "@shipyard-me/sdk";

const id = await readMeId("me1...");
if (meetsLevel(id, 1)) console.log("verified person");
```

## CLI

```bash
npm install -g @shipyard-me/cli     # gives you the `shipyard` command
npx @shipyard-me/cli meid me1...    # or run it once without installing
```

`npx shipyard` (without the scope) is an unrelated npm package; use the scoped name.

Run from a project folder (Foundry or CosmWasm). Add `--json` to any command for machine output;
`--network mainnet` works for reads only.

| Command | What it does |
| --- | --- |
| `shipyard meid <address>` | ME ID level and status for a me1 or 0x address |
| `shipyard balance <address>` | Balance in MEC |
| `shipyard tx <hash>` | Result, gas and explorer link; suggests Doctor on a failed tx |
| `shipyard convert <address>` | me1 to 0x and back |
| `shipyard compile` | `forge build`, or the wasm build plus `wasm-opt` into `artifacts/` |
| `shipyard test` | `forge test` or `cargo test` |
| `shipyard deploy` | Testnet only: runs tests, compiles, asks to confirm, deploys, writes `deployments.json` |
| `shipyard attest <address>` | 2 of 3 ME ID attestation for the registry; `--relay` submits it |
| `shipyard verify` | Re-checks every deployment, proof and template Shipyard cites; `--offline` uses the saved snapshot |

Deploy keys come from the environment and must be throwaway testnet keys:
`SHIPYARD_EVM_KEY` (Solidity) and `SHIPYARD_MNEMONIC` (CosmWasm, coin type 118). Details and refusal
codes: [`packages/cli/README.md`](packages/cli/README.md).

## MCP server (Claude Code, Cursor)

Claude Code:

```bash
claude mcp add shipyard -- npx shipyard-mcp
```

Cursor (`.cursor/mcp.json`) and other clients:

```json
{ "mcpServers": { "shipyard": { "command": "npx", "args": ["shipyard-mcp"] } } }
```

From a clone, use `node packages/mcp/bin/shipyard-mcp.mjs` as the command instead of `npx shipyard-mcp`.

12 tools: `me_id_lookup`, `get_balance`, `get_tx`, `chain_query`, `convert_address`, `list_templates`,
`scaffold_project`, `compile`, `run_tests`, `deploy`, `attest`, `doctor`. `deploy` refuses mainnet,
refuses when tests fail, and needs `confirm: true`, which the agent sets only after you approve.
Environment variables and tool details: [`packages/mcp/README.md`](packages/mcp/README.md).

## Attester API

Three signers on three hosts each read ME Hub on their own; `MeIdRegistry` accepts a proof signed by
2 of 3. Users prove their wallet with MetaMask `personal_sign`, Keplr `signArbitrary`, or (ME Pass)
a tiny MEC transfer with a one-time memo.

| Endpoint | What it does |
| --- | --- |
| `GET /challenge?address=&nonce=&issuedAt=` | The message to sign, or the transfer to send |
| `POST /attest` | Checks the proof and the ME ID, returns an EIP-712 signature valid 30 days |
| `POST /relay` | Submits 2 signatures to the registry; the relayer pays the gas |
| `GET /health` | Signer address, chain and registry; `?deep=1` also pings ME Hub |

Live testnet signers (registry `0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F`):

| Signer | Host | URL |
| --- | --- | --- |
| 1 | Netlify Functions | `https://shipyard-signer-1.netlify.app` |
| 2 | Cloudflare Workers, reads ME Hub through [`services/hub-relay`](services/hub-relay) | `https://shipyard-attester.shipyard-me-attester.workers.dev` |
| 3, also the relayer | Vercel | `https://shipyard-attester.vercel.app` |

```bash
export SHIPYARD_SIGNERS=https://shipyard-attester.vercel.app,https://shipyard-signer-1.netlify.app,https://shipyard-attester.shipyard-me-attester.workers.dev
export SHIPYARD_RELAYER=https://shipyard-attester.vercel.app
shipyard attest 0xYourAddress --min-level 1 --relay
```

All three run on serverless free plans that do not sleep: a request starts the function in about a second.
The Doctor API runs the same way on Vercel: `https://shipyard-doctor.vercel.app`.

Request and error formats, sub-accounts, rate limits and how to run a signer:
[`services/attester/README.md`](services/attester/README.md).

## Doctor

Doctor explains ME errors: cause, fix, evidence and sources. The 21 rules answer known traps offline;
Patrick's answer service adds search and an AI layer for the rest.

```ts
import { diagnoseError, scanProject } from "@shipyard-me/doctor";

diagnoseError("Validation error: Invalid opcode 0xc0"); // rule SIGNEXT: run wasm-opt --signext-lowering
scanProject("./my-app");                                                     // findings with file and line
```

**Doctor score (rules only): 30 of 30 on the ME error test set.** Reproduce it:

```bash
pnpm --filter @shipyard-me/doctor eval
```

The test set is [`packages/doctor/test/cases.json`](packages/doctor/test/cases.json); several of its
error texts were captured live on ME testnet. CI fails below 24 of 30.

## Telegram bot and Signals

[@Shipyard_ME_bot](https://t.me/Shipyard_ME_bot) runs on Cloudflare Workers with D1, on the free plan.

**Gate a group:** add the bot as an admin with the *Invite users via link* right, send `/gate on` and
`/gate level 1`, and turn on join requests. Each person who asks to join proves their wallet (ME Pass
micro-transfer, or a MetaMask or Keplr signature); when 2 of 3 attesters agree, the bot approves them.
A second Telegram account with the same ME ID is declined, and seats are re-checked every 24 hours.

**Developers:** `/meid`, `/tx`, `/doctor`, `/deploy`, `/help`.

**Signals:** `/watch <address>`, `/watch deploys`, `/watch meid`, `/watch transfers <MEC>` send chain
alerts to the chat. Link the CLI and your deploys and test runs report there too:

```bash
shipyard login --telegram          # then /link <code> in a private chat with the bot
shipyard notify "tests are green"
shipyard announce --group my-dao "v2 is live on testnet"
```

Full guide: [docs/telegram](https://shipyard-me.vercel.app/docs/telegram) and [signals](https://shipyard-me.vercel.app/signals).

## Testnet checks

**One command checks every claim:**

```bash
npx @shipyard-me/cli verify            # 59 claims, live on ME testnet
npx @shipyard-me/cli verify --offline  # the same claims against the saved snapshot
```

It re-reads every deployment, proof and template result Shipyard cites
([`evidence/claims.json`](evidence/claims.json)) and exits 1 if any no longer holds.

Deeper checks:

```bash
node scripts/day1-checks.mjs <me1-with-ME-ID> <me1-with-fixed-deposit>
SHIPYARD_TESTNET=1 SHIPYARD_TEST_ADDRESS=me1... pnpm --filter @shipyard-me/sdk test:testnet
SHIPYARD_TESTNET=1 SHIPYARD_TEST_ADDRESS=me1... SHIPYARD_TEST_TX=<hash> pnpm --filter @shipyard-me/doctor test:testnet
node scripts/testnet-contracts.mjs [me1-with-ME-ID]   # calls every deployed contract, read-only
```

The same checks run nightly in [`testnet.yml`](.github/workflows/testnet.yml).

Run records (transactions, addresses, logs) are in [`evidence/`](evidence).

**One person, two wallets, one seat.** A testnet ME ID links a sub-account; the main wallet joins the
CosmWasm membership and the sub-account is refused on chain ("this ME ID already holds a seat").
The sub-account votes once in the poll, and a wallet that is not linked is refused NOT_LINKED by
the attesters: [`evidence/second-wallet-dec12.md`](evidence/second-wallet-dec12.md).

## Deployed on ME testnet

| Contract | Address |
| --- | --- |
| MeIdRegistry (2 of 3 attesters) | `0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F` |
| OneHumanOneVotePoll (live demo, no end date) | `0x760bBD83154c07A03666e77F59D7BF670271fDc9` |
| OneHumanOneVotePoll (first deploy, closes Jan 7 2027) | `0xc128B226B6e872c49019C954513449F703171D4c` |
| MeIdMembership | `0xD0607842676e753c7458f7141aaf16B0F95f119B` |
| me-id-example (code 83) | `me1hf9sthktjpdd84fruely0pdqlv8gcxhpx2rm5rhmt42gt64v8g7swxgrg5` |
| me-gated-membership (code 84) | `me13c0qymncwge9y7d6jz8eyp5fj9cxm83yezycavf5k4g5t2pywwksmy3p9n` |
| me-escrow (code 85) | `me19lnz6jqczuwcersayv0mplgk47qzfaql0832d4la2hny4l4su9tsu46pt3` |
| me-savings-circle (code 86) | `me1sl04jnufm7c8gzk7u3asdh2m9xphrk5y7h9kazdklz6u3lf3twlsj2puaa` |

Transactions, explorer links and live queries: [`evidence/testnet-deploys.md`](evidence/testnet-deploys.md).
Machine-readable records: [`evidence/deployments-evm.json`](evidence/deployments-evm.json), [`evidence/deployments-cosmwasm.json`](evidence/deployments-cosmwasm.json).

## Contributing and security

[`CONTRIBUTING.md`](CONTRIBUTING.md), [`SECURITY.md`](SECURITY.md), [`CHANGELOG.md`](CHANGELOG.md).
MIT licence: [`LICENSE`](LICENSE).
