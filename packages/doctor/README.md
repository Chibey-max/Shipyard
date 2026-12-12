# @shipyard-me/doctor

Doctor's rules engine (DOC-01), read-only chain tools (DOC-03) and test set with eval (DOC-06).
It finds ME-specific mistakes in an error message or a project folder and gives the cause, the fix
and the sources. When no rule matches, it says unknown instead of guessing. Patrick's answer service
(DOC-04, DOC-07) runs these rules first, then search and the AI layer.

**Doctor score (rules only): 30 of 30 correct, 0 answered unknown, 0 wrong.**
Run `pnpm --filter @shipyard-me/doctor eval` to reproduce it. CI fails below 24 of 30.

## Use

```ts
import { diagnoseError, scanProject, diagnose } from "@shipyard-me/doctor";

diagnoseError("Unsupported query type: 'Stargate queries are disabled'");
// { known: true, rule: "STARGATE_OFF", cause: "...", fix: [...], sources: [...], evidence: [...], also: [...] }

scanProject("./my-app"); // findings with file and line for every trap in the project
diagnose({ error, path }); // the error first, then the project
```

## Rules

| ID | Detects | Error text | Project scan |
| --- | --- | --- | --- |
| MAINNET_PORT | Mainnet REST on port 1317 | yes | yes |
| DECIMALS | MEC amounts with 6 or 18 decimals | yes | yes |
| KEY_PATH | Ethereum key path 60 for me1 accounts | yes | yes |
| PREFIX | Bech32 prefix other than me | yes | yes |
| CHAIN_ID | Chain ID other than mechain_400-1 / EVM 400 | yes | yes |
| HTTP_RPC | http:// ME endpoint in an HTTPS web app | yes | yes |
| STARGATE_OFF | "Stargate queries are disabled" | yes | |
| QUERY_NOT_ALLOWED | Contract query outside ME's three allowed paths | yes | yes |
| DID_NOT_FOUND | codespace did, code 111 treated as a failure | yes | yes |
| DID_INACTIVE | Inactive ME ID treated as verified | yes | yes |
| RUST_EDITION | zeroize / base64ct too new for Rust 1.78 | yes | yes (Cargo.lock) |
| SIGNEXT | Wasm with sign-extension opcodes | yes | yes (build scripts) |
| CRATE_NAMES | Crate names that do not exist | yes | yes |
| EVM_TARGET | Solidity compiled for Shanghai or later (PUSH0) | yes | yes |
| GAS_PRICE | Fee below 0.02 umec per gas | yes | yes |
| FAUCET | Testnet account without MEC | yes | |
| SOLIDITY_ME_ID | Solidity trying to read ME ID directly | yes | yes |
| ADDRESS_CONVERT | Hashing to convert me1 and 0x | yes | yes |
| NO_TEST_ME_ID | Test wallet without an ME ID | yes | |
| FLOAT_OPS | Wasm with float instructions, which ME rejects | yes | yes (f32/f64 in contract src) |
| BOND_NOT_SCT | Fixed deposit not made with MsgDoFixedDepositForSctPrompt (staking 1115) | yes | yes |

When one error matches several rules, the most specific wins and the rest are listed in `also`.
The scan reads config, lockfiles, `.env` and source, and skips `node_modules`, `target`, `out`, `lib` and other build output.

## Chain tools

`ChainTools` gives Doctor's AI layer live, read-only facts:
- `tx_lookup`
- `chain_params`
- `me_id_lookup`
- `node_info`
- `balance`
- `evm_chain_id`

`CHAIN_TOOLS` holds their JSON schemas for function calling, and `run(name, args)` dispatches them.

```ts
const tools = new ChainTools(); // testnet
await tools.run("node_info"); // { network, appVersion, appCommit, latestHeight, matches, ... }
```

## Test set

`test/cases.json` holds 30 ME errors. Each has an expected rule, or `unknown` when no rule should claim it. Each also has an `origin` saying where the text comes from: wasmd and Cosmos SDK messages, ME Hub's source, other teams' notes, and Shipyard's own errors.

How it is scored:
- **correct:** the right rule, or unknown when unknown is expected
- **unknown:** Doctor declined
- **wrong:** anything else

`eval --api <url>` scores the full Doctor API instead of the rules alone.

**Caveat:** the cases were written alongside the rules, and none of the text comes from a live run yet, so the rules-only score is an upper bound. Add errors captured on ME testnet as they happen, then re-run.

## Tests

`pnpm --filter @shipyard-me/doctor test` runs:
- one test per rule
- the engine and project scan, including a check that Shipyard's own kits scan clean
- the chain tools against a fake Hub
- the eval

`pnpm --filter @shipyard-me/doctor test:testnet` runs the chain tools against live testnet (needs network access).
