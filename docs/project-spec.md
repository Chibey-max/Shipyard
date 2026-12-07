# Shipyard: Project Spec

Dec 5, 2026 · @Dave

## Summary

**Shipyard is the AI-native developer toolkit for ME Network: it takes a builder from zero to a deployed, ME ID-powered app in minutes, and brings ME ID to places it could not reach before.** We are entering MetaEarth Hackathon 2026: HARBOR in the Developer Tools and Infrastructure track (switch approved on 5 Dec; human judges score every submission, and the track does not affect the score). Submissions close 21 Dec at 4:59 PM Lagos time; we submit on 20 Dec.

**One-line pitch:** *"Build on ME in minutes, with ME ID everywhere: in Rust, in Solidity, in your AI coding agent, and in your Telegram group."*

### The five parts

| Part                 | What it does                                                                       | Who uses it                     |
|----------------------|------------------------------------------------------------------------------------|---------------------------------|
| ME ID Kit (Rust)     | One-call ME ID, stake and region checks inside CosmWasm contracts                  | Contract developers             |
| ME ID Kit (Solidity) | The first way to check ME ID in Solidity, through threshold-signed attestations    | The majority of Web3 developers |
| CLI and MCP server   | npx create-me-app plus ME tools for Claude Code, Cursor and other AI coding agents | Developers and AI agents        |
| Doctor               | Diagnoses ME-specific errors against the live chain                                | Developers stuck on setup       |
| Telegram ME ID Gate  | Admits only verified humans to a group; developer commands in chat                 | ME communities and developers   |

### Why it can win

- **No public competitor.** Of 19 public HARBOR projects on 5 Dec, none builds developer tools, and 4 build the same agent-wallet idea.

- **The organizers asked for it.** Their Developer Tools examples include deployment tools and on-chain data tools.

- **Real, documented pain.** Other teams' own notes show days lost to the same traps (section 2).

- **Three firsts on ME:** ME ID in Solidity, an MCP toolkit for AI coding agents, and ME ID-gated Telegram groups.

- **Adoption is the proof.** We publish v0.1 on 12 Dec and get other HARBOR teams to use it before judging.

## The problem

ME's flagship feature, ME ID, is out of reach for most developers, and every team building on ME rediscovers the same setup traps alone. The evidence comes from other teams' public build notes.

| Trap                                 | What happened                                                                                     | Source                                                                                                               |
|--------------------------------------|---------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------|
| Solidity cannot read ME ID           | ME Hub's EVM has only Ethereum's standard built-ins; nothing reads the identity module            | [wage-proof evidence](https://github.com/StuartYo/wage-proof/blob/main/docs/evidence/online-meid-evm-precompile.txt) |
| ME ID query disabled on testnet      | A team lost a day: the query was in ME's code but not yet deployed to testnet nodes (fixed later) | [wage-proof day 4](https://github.com/StuartYo/wage-proof/blob/main/docs/day4-cosmwasm.md)                           |
| Wrong package names in official docs | The Rust guide names packages that do not exist                                                   | [wage-proof day 4](https://github.com/StuartYo/wage-proof/blob/main/docs/day4-cosmwasm.md)                           |
| Rust build failures                  | New package versions need a newer Rust; ME's contract runtime needs an extra build flag           | [wage-proof day 4](https://github.com/StuartYo/wage-proof/blob/main/docs/day4-cosmwasm.md)                           |
| Balance always 0                     | Port 1317 on the mainnet server answers for an old, different chain; the real Hub is on 11317     | [Asset-Manager notes](https://github.com/mepass822-dot/Asset-Manager)                                                |
| Wrong decimals and keys              | MEC has 8 decimals, not 6; keys use Cosmos path 118, not Ethereum's 60                            | [Asset-Manager notes](https://github.com/mepass822-dot/Asset-Manager)                                                |
| No mainnet endpoints in the docs     | The developer page lists testnet endpoints only                                                   | [ME developer docs](https://docs.mec.me/docs/development-guides/for-developers)                                      |
| Few testers                          | Only 277 testnet ME IDs existed on 2 Dec                                                          | [Leash ID census](https://github.com/eltociear/leash-id)                                                             |

The result: ME has a claimed 6.3M verified users but a thin developer funnel, and Meta Earth says its next stage is application adoption ([The Block, sponsored](https://www.theblock.co/press-releases/405750/meta-earth-reaches-6m-verified-users-launching-me-730-campaign-to-celebrate-two-years-of-mainnet)). Apps need developers, and developers need tools.

## Architecture

<img src="media/image1.png" style="width:6in;height:4.00893in" alt="Shipyard architecture · 5 parts on ME Hub" />

Shipyard architecture · 5 parts on ME Hub

Rust contracts read ME ID directly from the Hub. Solidity contracts cannot, so the attester reads it for them and signs a statement the contract checks. The CLI, MCP server, Doctor and Telegram bot all sit on top of the same ME ID Kit.

## ME ID Kit for Rust (CosmWasm)

A Rust crate that gives any CosmWasm contract on ME Hub one-call access to everything ME lets contracts read, with the error handling done right. Owner: Dave. Done by 8 Dec.

**What ME allows (the only three queries):** /metaearth.did.Query/Did, /metaearth.wstaking.Query/FixedDeposit, /metaearth.wstaking.Query/Region, plus the custom multi_send message ([chain code](https://github.com/openmetaearth/me-hub/blob/main/app/keepers/wasm_me_query.go)).

### API (working name shipyard-me-id)

// Read an ME ID. Not found returns Level::None; any other failure is an error.  
pub fn me_id(q: &QuerierWrapper, addr: &str) -\> StdResult\<MeIdInfo\>;  
  
// Fail unless the address has an ACTIVE ME ID at or above min_level.  
pub fn require_me_id(q: &QuerierWrapper, addr: &str, min_level: KycLevel) -\> Result\<MeIdInfo, MeIdError\>;  
  
// Fixed deposits (MEC locked until a date), usable as a stake or bond.  
pub fn fixed_deposits(q: &QuerierWrapper, addr: &str) -\> StdResult\<Vec\<FixedDeposit\>\>;  
pub fn require_bond(q: &QuerierWrapper, addr: &str, min_umec: Uint128, until: Timestamp) -\> Result\<(), MeIdError\>;  
  
// Region details by ID (the ME ID record's region field is unused, so this cannot locate a user).  
pub fn region(q: &QuerierWrapper, region_id: &str) -\> StdResult\<RegionInfo\>;  
  
// MeIdInfo: did, address, status, kyc_level (None..Five), sub_account (linked EVM address)

### Rules the crate enforces

- Only DID_STATUS_ACTIVE counts as verified; inactive counts as none.

- "DID not found" (codespace did, code 111) maps to None. Every other error is returned as an error and **never** treated as verified or as none.

- Accept both proto-JSON (what the current wasmd returns) and raw protobuf responses, so a chain upgrade does not break contracts.

### Toolchain (pinned, from another team's failures)

- Rust 1.78, cosmwasm-std 1.5.x; build for wasm32-unknown-unknown.

- Shrink with wasm-opt -Oz --signext-lowering (npm binaryen, no Docker).

- Pin zeroize 1.8.1 and base64ct 1.6.0; newer versions need a newer Rust edition ([source](https://github.com/StuartYo/wage-proof/blob/main/docs/day4-cosmwasm.md)).

### Deliverables

- [ ] Crate with docs and examples

- [ ] Template contract me-gated-membership using it

- [ ] Unit tests with a mock querier: found at each level, not found, inactive, upstream error

- [ ] Testnet run against three wallets: Advanced (level two), Real-Person (level one), none

- [ ] Read the exact request and response formats for the two wstaking queries from ME Hub's proto files on day 1

Leash ID and wage-proof show these queries working; learn from their notes, but write our own code.

## ME ID Kit for Solidity

The most original part of Shipyard: **the first way for a Solidity contract on ME to require an ME ID.** EVM contracts cannot read ME's identity module ([evidence](https://github.com/StuartYo/wage-proof/blob/main/docs/evidence/online-meid-evm-precompile.txt)), so independent attesters read it and sign a statement, and the contract accepts the statement only with enough valid signatures. Owner: Dave. Done by 11 Dec.

### How it works

1.  The user's app calls the attester service with the wallet address.

2.  Each attester reads the ME ID from the Hub and signs a typed statement (EIP-712).

3.  The user sends one transaction to the app's contract, carrying the statement and signatures.

4.  The contract asks MeIdRegistry to check them, stores the result, and lets the call through.

### Signed statement

struct MeIdAttestation {  
address subject; // the EVM address being vouched for  
bytes32 didHash; // keccak256 of the ME ID's DID  
uint8 kycLevel; // 0 none, 1 Real-Person, 2 Advanced, up to 5  
uint64 issuedAt;  
uint64 expiresAt; // default 24 hours after issuedAt  
uint256 nonce; // single use  
}  
// EIP-712 domain: name "Shipyard MeIdRegistry", version "1", chainId, verifyingContract

### Contracts

| Contract             | Key functions                                                                                                                                                                                                                                                                                                                                           |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| MeIdRegistry         | submit(att, sigs): needs signatures from at least threshold distinct registered attesters, not expired, nonce unused. levelOf(addr), isVerified(addr, minLevel) (false once expired). revoke(addr, sigs) when an ME ID becomes inactive. Attester set and threshold managed by an owner key during the hackathon, with every change emitted as an event |
| MeIdGated (abstract) | modifier onlyMeId(uint8 minLevel) for addresses already in the registry; withMeId(att, sigs, minLevel) to submit and check in the same transaction; oneHumanOneSeat(didHash) helper so one ME ID cannot join twice with several wallets                                                                                                                 |

### Attester service (TypeScript)

- POST /attest { address } accepts 0x or me1. A 0x address is first resolved as an EVM sub-account linked to an ME ID, then as a main account; PinkHighland Manor resolves addresses the same way ([their README](https://github.com/Qq134243/pinkhighland-manor)).

- Reads x/did over the Hub REST API; testnet for development, mainnet (port 11317) for real users.

- Three attesters with separate keys on separate hosts; threshold 2 of 3.

- A public audit page re-checks every stored attestation against x/did and flags any mismatch.

### Security checklist

- [ ] EIP-712 domain includes chain ID and contract address (no cross-chain or cross-contract replay)

- [ ] OpenZeppelin ECDSA (no malleable signatures); signers must be distinct and sorted

- [ ] Nonces single use; expiry enforced on every read, not only on submit

- [ ] Foundry tests: valid, expired, too few signatures, duplicate signer, wrong domain, replayed nonce, revoked; fuzz the level and expiry

- [ ] Day 1: confirm which EVM version ME Hub runs. The chain's EVM code enables Shanghai and Cancun by default, but PinkHighland compiles for the older Paris target, so test a PUSH0 deploy before choosing

**Honest limit:** attesters are trusted parties. The threshold, short expiry, open audit page and open-source code reduce that trust but do not remove it. The real fix is an ME Hub upgrade that exposes identity to the EVM; Shipyard is the bridge until then.

## CLI and MCP server

One command starts a working ME project, and one MCP server gives any AI coding agent the same powers. Both share a TypeScript SDK. Owner: Dave, with the teammate on templates. Done by 14 Dec.

### npx create-me-app

Asks three questions (Solidity or Rust, which template, network) and generates a project that works on the first run:

- Contracts with the ME ID Kit already wired in, plus tests

- Correct network settings: chain IDs, HTTPS endpoints, 8 decimals, EVM target, pinned Rust toolchain

- Deploy script and a small Next.js page using the useMeId() hook

Then the shipyard command handles day-to-day work: deploy, meid \<address\>, convert \<address\>, faucet, doctor, verify.

### Templates

| Template                | What it shows                                             | Languages         |
|-------------------------|-----------------------------------------------------------|-------------------|
| ME ID membership        | Only verified humans join; one ME ID, one seat            | Solidity and Rust |
| Escrow                  | Payment released between two ME ID-verified parties       | Solidity          |
| Savings circle          | Members take turns receiving the pot; one human, one seat | Solidity          |
| One-human-one-vote poll | Each ME ID votes once, however many wallets it has        | Solidity          |

### MCP server tools (shipyard-mcp)

| Tool                             | What it does                                                                                |
|----------------------------------|---------------------------------------------------------------------------------------------|
| me_id_lookup                     | Level, status, DID and linked sub-account for any me1 or 0x address                         |
| get_balance, get_tx, chain_query | Balances in MEC (8 decimals), transactions, and an allowlist of Hub REST queries            |
| convert_address                  | me1 to 0x and back (same 20 bytes)                                                          |
| list_templates, scaffold_project | Create a project from a template with the agent's parameters                                |
| compile, run_tests               | Build and test the project                                                                  |
| deploy                           | Deploy to testnet; **refuses if tests fail**, refuses mainnet, and asks the user to confirm |
| attest                           | Fetch a signed ME ID attestation for an address                                             |
| doctor                           | Diagnose a project folder or an error message                                               |

The server also exposes the network reference and trap list (section 9) as MCP resources, so the agent reads facts instead of guessing them.

### Why the AI is reliable

The agent fills in tested templates and makes small edits; it does not write contracts from scratch. Nothing deploys unless the tests pass. That turns "AI wrote some code" into "AI shipped a tested contract".

## Shipyard Doctor

Doctor finds ME-specific mistakes in a project or an error message and gives the exact fix. It works in two layers: a fixed rule set that answers known traps instantly, and an AI layer on Groq that reads ME's own code and docs and queries the live chain before it answers. When neither layer finds support for an answer, Doctor says "unknown" instead of guessing. Owner: Dave. Done by 15 Dec.

**Usage:** shipyard doctor scans the project (Hardhat or Foundry config, Cargo.toml, .env, source) and runs live probes. shipyard doctor --error "\<text\>" diagnoses an error message. Each finding shows the rule, the evidence, the fix and a link.

### Rules (v1)

| ID                | Detects                                              | Fix                                                        |
|-------------------|------------------------------------------------------|------------------------------------------------------------|
| MAINNET_PORT      | Mainnet REST on port 1317 (answers for an old chain) | Use port 11317                                             |
| DECIMALS          | Amounts formatted with 6 decimals                    | MEC has 8                                                  |
| KEY_PATH          | Cosmos key path 60                                   | Use 118 for me1 accounts                                   |
| PREFIX            | Address prefix other than me                         | Use me                                                     |
| CHAIN_ID          | Wrong chain ID                                       | Testnet mechain_400-1 (EVM 400); mainnet me-chain          |
| HTTP_RPC          | Plain HTTP endpoint in an HTTPS web app              | Use the beta-hub-8545 and beta-hub-1317 HTTPS gateways     |
| STARGATE_OFF      | "Stargate queries are disabled"                      | The node predates the identity query; use an upgraded node |
| QUERY_NOT_ALLOWED | A contract query outside ME's three allowed paths    | Use Did, FixedDeposit or Region                            |
| DID_NOT_FOUND     | Error code 111 treated as a failure                  | It means "no ME ID"                                        |
| DID_INACTIVE      | Inactive ME IDs treated as verified                  | Check status is active                                     |
| RUST_EDITION      | edition2024 build error                              | Pin zeroize 1.8.1, base64ct 1.6.0                          |
| SIGNEXT           | Contract rejected for sign-extension opcodes         | wasm-opt --signext-lowering                                |
| CRATE_NAMES       | Package names copied from the docs that do not exist | Use cosmwasm-std, cosmwasm-schema                          |
| EVM_TARGET        | Invalid opcode on deploy                             | Set the EVM version found in the day-1 check               |
| GAS_PRICE         | Transaction rejected for low fees                    | 0.02 umec per gas, plus the network fee                    |
| FAUCET            | Insufficient funds on testnet                        | Faucet allows one claim per address per 24 hours           |
| SOLIDITY_ME_ID    | Solidity code trying to read ME ID directly          | Use the Solidity ME ID Kit                                 |
| ADDRESS_CONVERT   | Ethereum-style hashing to convert me1 and 0x         | Both are the same 20 bytes; only the encoding differs      |
| NO_TEST_ME_ID     | Test wallet has no ME ID                             | Get a testnet ME ID from the faucet page                   |

Sources for these rules: [wage-proof notes](https://github.com/StuartYo/wage-proof/blob/main/docs/day4-cosmwasm.md), [Asset-Manager notes](https://github.com/mepass822-dot/Asset-Manager), [ME developer docs](https://docs.mec.me/docs/development-guides/for-developers), [PinkHighland Manor](https://github.com/Qq134243/pinkhighland-manor).

### How Doctor learns ME (the "training")

Groq does not train models: it runs LoRA fine-tunes only for enterprise customers, and only adapters trained elsewhere ([Groq docs](https://console.groq.com/docs/lora)). Fine-tuning would also go stale the moment ME upgrades, as it did when the ME ID query went live in November. So Doctor gets its deep knowledge in three ways that stay current:

1.  **A knowledge base of ME itself.** Index the official repos (me-hub with its proto files and keepers, the ethermint fork, me-docs, the JS and Python SDKs, openroll), the docs site, and a casebook of known errors written in our own words from other teams' public notes. Rebuild it nightly from GitHub. Search is free: local embeddings plus keyword search in Postgres.

2.  **Live chain tools.** The model can call read-only tools while it diagnoses: node version and commit, chain parameters, ME ID lookup, balance, transaction, contract info, EVM chain ID and code. It checks the chain instead of assuming.

3.  **Strict grounding.** The model answers only from the retrieved sources and probe results, cites the file or link behind each claim, and says "unknown" otherwise.

**Flow:** rules first (instant, no AI cost); if no rule matches, retrieve the most relevant code and docs, run the chain tools, then ask Groq (openai/gpt-oss-120b, falling back to llama-3.3-70b-versatile) for a cited diagnosis.

**Free-tier budget:** Groq's free plan allows gpt-oss-120b 30 requests per minute, 1,000 per day and 8,000 tokens per minute ([apidog, Sep 2026](https://apidog.com/blog/groq-api-free/)). Keep each prompt under about 6,000 tokens and cache answers by error fingerprint.

**Proof it works:** a test set of 30 real ME errors with known fixes, taken from teams' notes and our own breakages. CI runs it, and the README states the exact score (for example "27 of 30 correct, 3 answered unknown, 0 wrong").

## Telegram ME ID Gate

A bot that lets group admins admit only verified humans, and gives developers Shipyard's tools in chat. It checks real ME IDs on mainnet for real communities. Owner: teammate. Done by 13 Dec.

### What we found about ME Pass

ME publishes no way for websites to ask ME Pass to sign a message. The developer docs name only MetaMask as a wallet ([ME developer docs](https://docs.mec.me/docs/development-guides/for-developers)). The ME Pass 3.0 announcement says wallet SDKs are "rolling out" but gives no details, and mentions mini-programs in Explore without a developer SDK ([ME Pass 3.0](https://dev.to/metaearth/introducing-me-pass-30-a-developers-gateway-to-modular-web3-50kk)). So the bot offers two ways to prove a wallet, and the second works with ME Pass today.

| Method         | Who it suits                                           | How it proves the wallet                                                                                                                                                                             |
|----------------|--------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Signature      | Keplr (me1) or MetaMask (linked EVM sub-account) users | Sign a one-time message (Keplr signArbitrary, MetaMask personal_sign); no gas                                                                                                                        |
| Micro-transfer | Anyone, including ME Pass users                        | Send an exact, unique tiny amount (for example 0.00012345 MEC) to the bot's address within 15 minutes; the server watches the chain for it. Costs the user that amount plus about 0.0001 MEC in fees |

### Join flow

1.  The admin adds the bot with permission to approve members, turns on "approve new members", and runs /setup: minimum KYC level, network, optional minimum MEC fixed deposit.

2.  A user taps "Request to join". Telegram sends the bot a join request; the bot messages the user a one-time link.

3.  On the verify page, the user proves their wallet by either method.

4.  The server reads the ME ID live (resolving EVM sub-accounts first) and checks the one-human-one-seat rule for that group.

5.  The bot approves or declines the request and tells the user why.

6.  A daily job re-checks every seat; a member whose ME ID becomes inactive is removed.

### Data stored

| Table      | Fields                                                                              |
|------------|-------------------------------------------------------------------------------------|
| seats      | group ID, Telegram user ID, wallet address, hash of the DID, KYC level, verified at |
| challenges | ID, Telegram user ID, group ID, method, nonce or amount, expires at, status         |

No names, documents or DIDs in plain text. Stack: grammY (Node), a Next.js verify page on Vercel, a small chain-watching worker, Postgres on a free tier.

### Developer commands

/meid \<address\> · /doctor \<error\> · /tx \<hash\> · /deploy \<template\> (returns a browser link to sign). Watching and notifications are covered by Signals, below.

### Shipyard Signals: terminal, communities and chain alerts

Proposed by the teammate. It turns the bot into the developer's link to their community, and gives ME creators a live view of the chain in Telegram. The bot side is the teammate's; the CLI hooks are Dave's. It adds about 2 days, so it fits only if templates drop from 4 to 3 when needed.

| Feature                                    | How it works                                                                                                                                                                                                                                     | Priority |
|--------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------|
| **1. Terminal to bot**                     | shipyard login --telegram shows a one-time code; the developer sends /link \<code\> to the bot. After that, shipyard notify "\<message\>" posts from the terminal, and the CLI reports deploys, test failures and verify results automatically   | Must     |
| **2. Announcements to chosen communities** | The developer picks groups where they are an admin and the bot is a member; each group opts in with /allow. shipyard announce --group \<name\>, or an automatic post after a deploy, sends a templated message with explorer links. Rate-limited | Must     |
| **3. Chain alerts for ME creators**        | /watch \<address or contract\>, /watch meid \<address\> (alerts when an ME ID's status changes), /watch deploys (new contracts), /watch transfers \<min MEC\>. A worker subscribes to new blocks over the Hub RPC and filters them               | Should   |
| Full firehose of every transaction         | Cut: noisy and heavy. The filtered feeds in row 3 cover the same need                                                                                                                                                                            | Won't    |

**Telegram limits to design around:** a bot can post only in groups it has been added to, and can message only people who have started a chat with it first.

## Network reference

Everything below is baked into create-me-app and checked by Doctor. Testnet values come from the [ME developer docs](https://docs.mec.me/docs/development-guides/for-developers) unless marked; mainnet values come from another team's probing ([Asset-Manager notes](https://github.com/mepass822-dot/Asset-Manager)), because the docs list none.

| Setting                | Testnet                                                                                                                        | Mainnet                                   |
|------------------------|--------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------|
| Cosmos chain ID        | mechain_400-1                                                                                                                  | me-chain                                  |
| EVM chain ID           | 400                                                                                                                            | Confirm on day 1                          |
| Hub RPC                | https://beta-hub-26657.explorer-testnet.me                                                                                     | http://118.175.0.247:16657                |
| Hub REST               | https://beta-hub-1317.explorer-testnet.me                                                                                      | http://118.175.0.247:11317 (**not** 1317) |
| EVM JSON-RPC           | https://beta-hub-8545.explorer-testnet.me ([PinkHighland](https://github.com/Qq134243/pinkhighland-manor); confirm exact host) | Confirm on day 1                          |
| gRPC                   | https://beta-da-9090.explorer-testnet.me:9090                                                                                  | Not published                             |
| Explorer               | https://www.explorer-testnet.me/                                                                                               | https://explorer.mec.me/                  |
| Faucet and test ME IDs | [mec.me/en-US/faucet](https://www.mec.me/en-US/faucet), one claim per address per 24 hours                                     | Not applicable                            |

### Constants

| Item                 | Value                                                                                                                   |
|----------------------|-------------------------------------------------------------------------------------------------------------------------|
| Denom                | umec; 1 MEC = 100,000,000 umec (8 decimals)                                                                             |
| Address prefix       | me; me1... and 0x... are the same 20 bytes                                                                              |
| Key path             | m/44'/118'/0'/0/n (Cosmos)                                                                                              |
| Fees                 | Gas price 0.02 umec per gas, network fee 10,000 umec, gas limit 500,000                                                 |
| ME ID lookup (REST)  | /metaearth/did/did?address=\<me1 address\>                                                                              |
| Contract upload      | Open to everyone on testnet ([evidence](https://github.com/StuartYo/wage-proof/blob/main/docs/evidence/cw-b-proto.txt)) |
| Testnet ME ID levels | 1 = Real-Person, 2 = Advanced ([source](https://github.com/StuartYo/wage-proof/blob/main/docs/day3-meid.md))            |
| EVM version          | To confirm on day 1 (Shanghai on by default in the EVM code; another team compiles for Paris)                           |

## Repo layout and tech stack

One monorepo, with every part sharing the same SDK and network config. Everything runs on free tiers, so the build costs \$0.

shipyard/  
packages/  
sdk/ @shipyard-me/sdk: ME ID lookup, attestations, address conversion, network config  
react/ @shipyard-me/react: useMeId()  
cli/ create-me-app and the shipyard command  
mcp/ shipyard-mcp  
doctor/ rules and live probes (used by the CLI, MCP server and bot)  
contracts/  
solidity/ MeIdRegistry, MeIdGated, Solidity templates (Foundry)  
cosmwasm/ shipyard-me-id crate, me-gated-membership  
services/  
attester/ attestation API (run as 3 instances)  
bot/ Telegram bot and chain-watching worker  
apps/  
web/ docs site, verify page, audit page, no-wallet address checker  
templates/ project templates for create-me-app  
evidence/ recorded runs: transaction hashes and outputs  
.github/ CI workflows

| Area                 | Choice                                                                    |
|----------------------|---------------------------------------------------------------------------|
| Language and tooling | TypeScript on Node 20, pnpm workspaces                                    |
| Solidity             | Foundry, OpenZeppelin, ethers v6                                          |
| Rust                 | Rust 1.78, cosmwasm-std 1.5, binaryen for wasm-opt                        |
| Chain access         | CosmJS, Hub REST                                                          |
| AI                   | MCP TypeScript SDK; Groq or Gemini free tier for Doctor's explanations    |
| Telegram             | grammY                                                                    |
| Web                  | Next.js on Vercel                                                         |
| Database             | Postgres on a free tier (Neon or Supabase)                                |
| CI                   | GitHub Actions                                                            |
| Publishing           | npm scope @shipyard-me and crates.io (check both names are free on day 1) |

## Team split and timeline

<img src="media/image2.png" style="width:6in;height:4.16071in" alt="build plan · 6 to 21 Dec 2026" />

build plan · 6 to 21 Dec 2026

Dave owns the contracts, the attester, the CLI, the MCP server and Doctor; the teammate owns the Telegram gate, templates, the web pages and the visual design. The v0.1 release on 12 Dec starts the adoption push, which runs until the freeze.

**Day-1 checks (6 Dec):** EVM version via a PUSH0 test deploy, the exact EVM HTTPS host, the mainnet x/did lookup on port 11317, the wstaking query formats, and that the npm and crates.io names are free.

**If we fall behind, cut in this order:** bot /watch and /deploy; Doctor rules beyond the 10 most common; templates from 4 to 2; fixed-deposit and region options. **Never cut:** tests, shipyard verify, the Solidity attestations, the Telegram join flow, the video.

## Testing, verification and CI

Every claim in the README must be checkable by a judge in one command. That is the lesson from Kyrve's win and Leash ID's polish.

| Layer                 | What we test                                                                                                                                | Tool                                                            |
|-----------------------|---------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------|
| Solidity              | Registry and templates: valid, expired, too few signatures, duplicate signer, wrong domain, replayed nonce, revoked; fuzz levels and expiry | Foundry, Slither                                                |
| Rust                  | Crate with a mock querier: each KYC level, not found, inactive, upstream error; template contract                                           | cargo test, clippy                                              |
| TypeScript            | SDK, address conversion, Doctor rules (one test per rule), bot handlers, attester                                                           | Vitest                                                          |
| Testnet runs          | Deploy; verified wallet joins; unverified wallet refused; expired attestation refused; bot approves and declines                            | Scripts that save each output and transaction hash to evidence/ |
| Local chain (stretch) | Rust tests on a single-node ME Hub built from openmetaearth/me-hub in CI, as Leash ID does                                                  | GitHub Actions                                                  |

### npx shipyard verify

Reads evidence/claims.json (every address, transaction hash and expected outcome we cite), re-checks each one against the chain, and exits with an error on any mismatch. CI runs it on every push; judges can run it themselves.

### Definition of done, per part

- [ ] Tests pass in CI

- [ ] At least one recorded testnet run in evidence/

- [ ] Listed in claims.json and passing verify

- [ ] Documented on the docs site with a copy-paste example

- [ ] README states exact numbers: test counts, contract addresses, transaction hashes

## Demo and submission

The video runs 4 minutes 40 seconds, inside HARBOR's 3 to 5 minute limit. The judges' guide repeats the same steps so judges can try them.

1.  **The problem (30 s):** three real traps from other teams' notes, and the fact that Solidity cannot read ME ID.

2.  **Telegram (60 s):** request to join a gated "ME Builders" group, prove a wallet, get admitted with a real ME ID. A wallet with no ME ID is declined, with the reason.

3.  **AI builds on ME (90 s):** in Claude Code with Shipyard connected: "Build a savings circle where only Advanced ME IDs can join." A Solidity contract with onlyMeId(2) deploys to testnet after its tests pass. A verified wallet joins; an unverified one is refused on chain.

4.  **Doctor (40 s):** a project pointed at the wrong mainnet port is diagnosed and fixed.

5.  **Proof (40 s):** the list of HARBOR teams using Shipyard, install counts, and npx shipyard verify passing.

6.  **Try it (20 s):** join the gated group, or run npx create-me-app.

### Submission checklist (deadline 21 Dec, 4:59 PM Lagos; we submit 20 Dec)

- [ ] Project description: target users, problem, core features, how we use ME

- [ ] Repo link, final commit, run instructions

- [ ] Commit history showing all work was done during HARBOR

- [ ] Demo video in English, 3 to 5 minutes

- [ ] Live links: docs site, verify page, Telegram group, npm packages

- [ ] Run records: contract addresses, code IDs, transaction hashes

- [ ] JUDGES.md: a 10-minute tour with evidence for each judging criterion

- [ ] Limitations stated as specific, testable sentences

- [ ] "Used by" list of HARBOR teams, with links

### README and docs: features without a UI

Most of Shipyard has no screen, so judges only see it if the README shows them how (the teammate's point). The README links to a docs page for each, with copy-paste setup:

- [ ] **MCP server:** config snippets for Claude Code, Cursor and other MCP clients, the tool list, and an example prompt

- [ ] **CLI:** create-me-app and every shipyard command with sample output

- [ ] **Telegram:** bot commands, ME ID Gate setup for admins, Signals linking (shipyard login --telegram)

- [ ] **Attester API:** endpoint, request and response, signed statement format

- [ ] **Packages:** npm and crate install lines with a 10-line example each

- [ ] **Doctor:** how to run it, the rule list, and the test-set score

## Risks, limits and sources

| Risk                                     | Mitigation                                                                              |
|------------------------------------------|-----------------------------------------------------------------------------------------|
| Track switch refused                     | Resolved: switch approved on 5 Dec                                                      |
| Scope overrun (5 parts, 2 people)        | Build order and cut order above; v0.1 on 12 Dec is already a complete product           |
| EVM version or endpoint surprises        | Day-1 checks on 6 Dec                                                                   |
| Judges question attester trust           | Threshold signatures, short expiry, public audit page, and the limit stated plainly     |
| Low adoption by other teams              | Message teams directly, offer to integrate it for them, and fix their setup with Doctor |
| A private competitor reveals a dev tool  | Solidity ME ID and the Telegram gate are hard to copy in two weeks; release early       |
| Micro-transfer verification feels clunky | Signature path for Keplr and MetaMask users; clear instructions on the verify page      |
| Overlap with Leash ID's MCP server       | Theirs covers agent payments only; say so in the README                                 |
| Prize payment needs the captain's ME ID  | Captain completes advanced ME ID verification if we place                               |

### Limits we state ourselves

- Solidity ME ID relies on trusted attesters until ME exposes identity to the EVM.

- No RollApp support: launching one needs a 10,000 MEC stake ([RollApp guide](https://github.com/openmetaearth/me-docs/blob/main/docs/development-guides/developer-guide/rollup.md)).

- ME Pass cannot sign web messages through any published method; ME Pass users verify by micro-transfer.

- Regions cannot locate a user, because the ME ID record's region field is unused.

- Testnet ME IDs are simulated identities; real-human guarantees come from mainnet.

### Sources

- [HARBOR event page](https://www.mec.me/en-US/hackathon/harbor)

- [ME developer docs](https://docs.mec.me/docs/development-guides/for-developers), [RollApp guide](https://github.com/openmetaearth/me-docs/blob/main/docs/development-guides/developer-guide/rollup.md)

- [ME Hub contract query list](https://github.com/openmetaearth/me-hub/blob/main/app/keepers/wasm_me_query.go), [ME's EVM code](https://github.com/openmetaearth/ethermint)

- [ME Pass 3.0 announcement](https://dev.to/metaearth/introducing-me-pass-30-a-developers-gateway-to-modular-web3-50kk), [ME Pass on the App Store](https://apps.apple.com/us/app/me-pass-meta-earth-pass/id6475705957)

- wage-proof notes: [ME ID fields](https://github.com/StuartYo/wage-proof/blob/main/docs/evidence/cw-b-proto.txt), [EVM check](https://github.com/StuartYo/wage-proof/blob/main/docs/evidence/online-meid-evm-precompile.txt), [Rust build](https://github.com/StuartYo/wage-proof/blob/main/docs/day4-cosmwasm.md), [ME ID levels](https://github.com/StuartYo/wage-proof/blob/main/docs/day3-meid.md)

- [Leash ID](https://github.com/eltociear/leash-id), [Asset-Manager notes](https://github.com/mepass822-dot/Asset-Manager), [PinkHighland Manor](https://github.com/Qq134243/pinkhighland-manor)

- [The Block: 6M verified users (sponsored)](https://www.theblock.co/press-releases/405750/meta-earth-reaches-6m-verified-users-launching-me-730-campaign-to-celebrate-two-years-of-mainnet)

- Background research and competitor list: [HARBOR research doc](https://claude.ai/artifact/TKHy5W2K2sdLiLn5AJSDAF)
