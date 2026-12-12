import { LANGUAGES, TESTNET, type Language, type Template } from "./catalogue.ts";
import { KIT_DIR } from "./rust.ts";

export interface DocContext {
  project: string;
  template: Template;
  language: Language;
  /** Rust package name (the wasm file is this with _ for -) */
  crate?: string;
  /** Solidity library versions, by lib folder */
  libs?: Record<string, string>;
}

const NETWORK_TABLE = [
  "| Setting | ME testnet |",
  "| --- | --- |",
  `| Cosmos chain ID | \`${TESTNET.chainId}\` |`,
  `| EVM chain ID | \`${TESTNET.evmChainId}\` |`,
  `| Hub RPC | ${TESTNET.rpc} |`,
  `| Hub REST | ${TESTNET.rest} |`,
  `| EVM JSON-RPC | ${TESTNET.evmRpc} |`,
  `| Explorer | ${TESTNET.explorer} |`,
  `| Faucet | ${TESTNET.faucet} (one claim per address a day) |`,
  `| Denom | \`${TESTNET.denom}\`: 1 MEC = 100,000,000 umec (8 decimals) |`,
  "| Fees | 0.02 umec per gas, and at least 10,000 umec per transaction |",
  `| ME ID registry (EVM) | \`${TESTNET.registry}\` |`,
].join("\n");

function fence(lang: string, body: string): string {
  return `\`\`\`${lang}\n${body}\n\`\`\``;
}

function solidityReadme(c: DocContext): string {
  const s = c.template.solidity!;
  const libs = Object.entries(c.libs ?? {})
    .map(([name, v]) => `${name === "openzeppelin-contracts" ? "OpenZeppelin Contracts" : name}${v ? ` ${v}` : ""}`)
    .join(" and ");
  return `## Start

${fence("bash", "forge test                # build and run the tests\ncp .env.example .env      # then add a throwaway testnet key")}

You need [Foundry](https://book.getfoundry.sh/getting-started/installation). Nothing else to install: \`lib/\` already holds the library code the contracts import.

## What is here

| Path | What it is |
| --- | --- |
| \`src/${s.contract}.sol\` | Your contract |
| \`src/me-id/\` | ME ID Kit for Solidity: \`MeIdGated\` (the \`onlyMeId\` and \`withMeId\` modifiers), the registry and its interface |
| \`test/\` | Tests. \`utils/RegistryFixture.sol\` deploys a real \`MeIdRegistry\` with three test attesters. |
| \`lib/\` | The files of ${libs || "forge-std and OpenZeppelin Contracts"} that the contracts import, with their licenses |
| \`foundry.toml\` | Solidity 0.8.24 for EVM Paris, and the \`me_testnet\` RPC |
| \`.env.example\` | ME testnet settings and the deploy key |

## How it works

ME's EVM cannot read ME ID from ME Hub. Three attesters read it and sign a statement; Shipyard's
\`MeIdRegistry\` stores it once 2 of 3 agree, and your contract trusts that registry.

${c.template.howItWorks.solidity!.map((l) => `- ${l}`).join("\n")}

## Deploy to ME testnet

1. Make a new wallet for testing and get testnet MEC for it from the [faucet](${TESTNET.faucet}).
2. Put its private key in \`.env\` as \`SHIPYARD_EVM_KEY\`. Never use a key that holds real funds.
3. Deploy with the Shipyard CLI. It runs the tests, checks the RPC is ME testnet (chain ${TESTNET.evmChainId}) and asks before sending.

${fence(
  "bash",
  `npm install -g @shipyard-me/cli     # once: gives you the shipyard command
set -a; . ./.env; set +a
shipyard deploy --contract ${s.contract} \\
  --args '${s.args}'`,
)}

The first argument is Shipyard's \`MeIdRegistry\` on testnet. The CLI writes the address to
\`deployments.json\`. Read it back with \`cast call <address> "minLevel()(uint8)" --rpc-url me_testnet\`.

## Getting a wallet verified

A wallet passes \`onlyMeId\` once the registry holds a live proof for it. Set \`SHIPYARD_SIGNERS\` in \`.env\`
to the three attester URLs, then \`shipyard attest <0x address> --min-level 1 --relay\` asks them for a proof and submits it. Proofs last at most 30 days; reads return 0 once one expires.

## ME rules this project already follows

- Only an ACTIVE ME ID counts. Levels on testnet: 1 is Real person, 2 is Advanced.
- ME testnet's EVM rejects PUSH0, so \`foundry.toml\` compiles for Paris. Keep \`evm_version = "paris"\`.
- MEC has 8 decimals on ME Hub (1 MEC = 100,000,000 umec). On the EVM side, balances have 18 decimals: umec times 10^10.
- One ME ID, one seat: \`oneHumanOneSeat\` binds a seat to the first wallet of each person.
`;
}

function rustReadme(c: DocContext): string {
  const r = c.template.rust!;
  const wasm = c.crate!.replace(/-/g, "_");
  return `## Start

${fence("bash", "cargo test                # run the tests\ncp .env.example .env      # then add a throwaway testnet mnemonic")}

You need [rustup](https://rustup.rs). \`rust-toolchain.toml\` pins Rust 1.78 with the \`wasm32-unknown-unknown\`
target; rustup installs it on the first \`cargo\` command.

## What is here

| Path | What it is |
| --- | --- |
| \`src/\` | Your contract: \`contract.rs\` (instantiate, execute, query), \`msg.rs\`, \`state.rs\` and the unit tests |
| \`${KIT_DIR}/\` | ME ID Kit for Rust: \`require_me_id\`, \`require_me_id_via_main\` and \`MockMeQuerier\` for tests |
| \`Cargo.lock\` | Pins \`zeroize\` 1.8.1 and \`base64ct\` 1.6.0; newer ones need Rust newer than 1.78 |
| \`.cargo/config.toml\` | \`cargo wasm\` builds the contract for ME Hub |
| \`.env.example\` | ME testnet settings and the deploy mnemonic |

## How it works

The contract reads ME ID straight from ME Hub with one query, so a wallet with an ACTIVE ME ID passes with nothing to submit.

${c.template.howItWorks.rust!.map((l) => `- ${l}`).join("\n")}

## Build for ME Hub

${fence(
  "bash",
  `cargo wasm
mkdir -p artifacts
npx -y -p binaryen@116 wasm-opt -Oz --signext-lowering --strip-debug \\
  target/wasm32-unknown-unknown/release/${wasm}.wasm -o artifacts/${wasm}.wasm`,
)}

ME Hub's wasmvm rejects sign-extension opcodes, so \`--signext-lowering\` is required. \`shipyard compile\`
runs the same steps and checks the result.

## Deploy to ME testnet

1. Make a new testnet account (coin type 118, \`me1...\`) and get testnet MEC from the [faucet](${TESTNET.faucet}).
2. Put its mnemonic in \`.env\` as \`SHIPYARD_MNEMONIC\`. Never use one that holds real funds.
3. Deploy with the Shipyard CLI. It runs the tests, builds, checks the chain is \`${TESTNET.chainId}\` and asks before sending.

${fence(
  "bash",
  `npm install -g @shipyard-me/cli     # once: gives you the shipyard command
set -a; . ./.env; set +a
shipyard deploy --args '${r.instantiate}'`,
)}

## ME rules this project already follows

- Only an ACTIVE ME ID counts. "Not found" is \`codespace: did, code: 111\`; the kit turns it into \`MeIdError::NotFound\`.
- ME ID lives on the main account. A linked sub-account proves itself with \`require_me_id_via_main\`.
- MEC has 8 decimals: 1 MEC = 100,000,000 umec. Every amount in messages is in umec.
- No floats: ME rejects any wasm with a float instruction, even one that never runs.
- Uploads over 800 KB are refused. The release profile strips debug info, which keeps a contract near 220 KB.
- Every transaction pays at least 10,000 umec in fees, whatever its gas.
`;
}

export function readme(c: DocContext): string {
  const t = c.template;
  const lang = LANGUAGES[c.language].label;
  const body = c.language === "solidity" ? solidityReadme(c) : rustReadme(c);
  return `# ${c.project}

${t.name} on ME Network: ${t.summary.charAt(0).toLowerCase()}${t.summary.slice(1)}

Made with \`npx create-me-dapp\` from Shipyard template ${t.requirement} (${lang}). It runs on ME testnet.

${body}
## Network

${NETWORK_TABLE}

## Help

- Paste any ME error into \`shipyard doctor "<error>"\` for the likely cause and a cited fix.
- Check a wallet's ME ID with \`shipyard meid <me1 or 0x address>\`.
`;
}

export function envExample(c: DocContext): string {
  const key =
    c.language === "solidity"
      ? `# Deploy key: a new testnet-only wallet, funded from the faucet. Never a key with real funds.
SHIPYARD_EVM_KEY=

# Attester URLs for shipyard attest (comma separated)
SHIPYARD_SIGNERS=`
      : `# Deploy account: a new testnet-only mnemonic (coin type 118), funded from the faucet.
SHIPYARD_MNEMONIC=`;
  return `# Copy to .env and fill in the key. .env stays out of git.
# Shipyard deploys to ME testnet only.

${key}

SHIPYARD_NETWORK=testnet

# ME testnet settings, for your scripts and frontend
ME_CHAIN_ID=${TESTNET.chainId}
ME_EVM_CHAIN_ID=${TESTNET.evmChainId}
ME_HUB_RPC=${TESTNET.rpc}
ME_HUB_REST=${TESTNET.rest}
ME_EVM_RPC=${TESTNET.evmRpc}
ME_EXPLORER=${TESTNET.explorer}
# 1 MEC = 100000000 umec (8 decimals)
ME_DENOM=${TESTNET.denom}
ME_ID_REGISTRY=${TESTNET.registry}
`;
}

export function gitignore(language: Language): string {
  const build = language === "solidity" ? ["out/", "cache/", "broadcast/"] : ["target/", "artifacts/"];
  return [".env", ...build, "node_modules/", ".DS_Store", ""].join("\n");
}
