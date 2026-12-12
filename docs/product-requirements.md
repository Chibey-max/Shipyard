# Shipyard: Product Requirements (PRD)

Dec 6, 2026 · @Dave

## Summary

Dave and Patrick build Shipyard to full completion in 10 days, Dec 7 to Dec 17, 2026, live on ME testnet with no mocked parts. Dec 18 to 21 is for the video and submission; the deadline is Dec 21 at 4:59 PM Lagos time (15:59 UTC).

**What Shipyard is.** The developer toolkit for ME Network. It makes ME ID, ME's proof that a wallet belongs to a real verified person, usable in one line of Rust or Solidity. Around that core it adds a CLI, an MCP server for AI coding agents, an AI Doctor for ME errors, a Telegram bot, and a website.

**What ships by Dec 17:**

1.  ME ID Kit for Rust (CosmWasm crate)

2.  ME ID Kit for Solidity (contracts plus a 2-of-3 attester service)

3.  CLI: npx create-me-app and shipyard

4.  MCP server: shipyard-mcp

5.  Doctor: rules plus Groq, grounded on ME's repos and live chain data

6.  Telegram bot: ME ID Gate, developer commands and Signals

7.  Website: Landing, Verify, Check, Doctor, Docs, Templates, live demo, Signals

8.  Contract templates, docs, tests, CI and ME run records

**Goals and how we measure them:**

| Goal                  | Measure at Dec 17                                                                            |
|-----------------------|----------------------------------------------------------------------------------------------|
| Everything is real    | Every feature works on ME testnet; zero mock data in the website                             |
| Judges see it fast    | Landing to a finished Verify in under 2 minutes; Verify alone under 60 seconds on a phone    |
| It is useful today    | v0.1 published on npm and crates.io by Dec 12; at least 5 developers outside the team try it |
| Doctor is trustworthy | 24 or more of 30 real ME errors solved in the test set, with sources                         |
| It is solid           | Kits covered by tests in CI; every contract deployed on testnet with recorded transactions   |

**Related docs:** the [Project Spec](https://claude.ai/artifact/NZvVXxVczUfvbuYGMHfTfA) holds the technical detail and network constants; the [Design Brief](https://claude.ai/artifact/UY3P9kcm31sSxpCWqz2uyB) holds every page. This PRD says who builds what, when, and what "done" means.

## Team and ownership

Dave owns the kits and everything that touches contracts; Patrick owns the Telegram bot and the website build. The CLI, MCP server and Doctor are split down clean seams so neither person waits on the other.

| Area                                                                                    | Dave                                                                      | Patrick                                                                                                              |
|-----------------------------------------------------------------------------------------|---------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------|
| ME ID Kit for Rust                                                                      | All                                                                       | Reviews PRs                                                                                                          |
| ME ID Kit for Solidity and attester service                                             | All                                                                       | Reviews PRs                                                                                                          |
| Shared SDK (packages/sdk): chain client, ME ID reads, address conversion, attest client | All                                                                       | Uses it in the bot and website                                                                                       |
| CLI                                                                                     | Chain commands: meid, balance, tx, convert, compile, test, deploy, attest | create-me-app scaffolder, CLI shell (help, config, output style), login --telegram, notify, announce, doctor command |
| MCP server                                                                              | All tools and the server, since every tool wraps the SDK                  | Tests it in Claude Code and Cursor, writes the setup docs                                                            |
| Doctor                                                                                  | Rules engine (19 rules), live chain tools, the 30-case test set           | Knowledge index (repo ingestion and search), Groq answer service, Doctor API                                         |
| Telegram bot                                                                            | Reviews the ME ID checks                                                  | All: ME ID Gate, developer commands, Signals                                                                         |
| Contract templates                                                                      | Contracts and tests (4 templates)                                         | Wires them into create-me-app                                                                                        |
| Website                                                                                 | Design (done) and design review; Verify page wiring to the attester       | Builds every page and component                                                                                      |
| Docs                                                                                    | Kit, CLI chain, MCP, Verify and network pages                             | Quickstart, bot, Signals, Doctor and template pages, README                                                          |
| Repo, CI and releases                                                                   | CI pipeline and releases                                                  | Monorepo setup and hosting                                                                                           |

### Working agreements

- **Daily sync:** 15 minutes at 9 PM Lagos time: what shipped, what's blocked, tomorrow's plan.

- **Tracking:** one GitHub issue per requirement ID in this PRD (for example RUST-03), on one project board.

- **Code review:** every PR is reviewed by the other person within 12 hours. main stays green; nobody pushes to it directly.

- **Blockers:** anything blocked for more than 2 hours goes in the team chat right away, not at the evening sync.

- **Cost:** everything runs on free tiers and testnet MEC. Nobody adds a paid service.

### Hosting (all free tiers)

| Service                         | Where                                                                                                                                  | Owner   |
|---------------------------------|----------------------------------------------------------------------------------------------------------------------------------------|---------|
| Website                         | Vercel                                                                                                                                 | Patrick |
| Telegram bot and Signals worker | Render or Fly.io free tier                                                                                                             | Patrick |
| Doctor API and knowledge index  | Render free tier with Supabase Postgres                                                                                                | Patrick |
| Attester signers                | Three signers on three different hosts (for example Render, Vercel functions and Cloudflare Workers) so no single host controls 2 of 3 | Dave    |
| Packages                        | npm (create-me-app, @shipyard-me/\*, shipyard-mcp) and crates.io                                                                       | Dave    |

## Scope

Must items are the submission; nothing ships without them. Should items are planned and expected. Could items are built only if the Must and Should items are done by Dec 15.

| Priority | Item                                                                                                                |
|----------|---------------------------------------------------------------------------------------------------------------------|
| Must     | Rust kit: me_id, require_me_id, fixed_deposits, require_bond, region, with a mock querier for tests                 |
| Must     | Solidity kit: MeIdRegistry, MeIdGated (onlyMeId, withMeId, oneHumanOneSeat)                                         |
| Must     | Attester service with 3 independent signers, 2 of 3 threshold, signature and micro-transfer proof of ownership      |
| Must     | SDK and CLI: create-me-app plus the chain commands                                                                  |
| Must     | MCP server with all 12 tools, working in Claude Code and Cursor                                                     |
| Must     | Doctor: rules, knowledge index, Groq answers with sources, 30-case test set                                         |
| Must     | Telegram ME ID Gate (join requests approved or declined by ME ID) and /meid, /doctor, /tx                           |
| Must     | Signals 1 and 2: terminal to bot (login --telegram, notify, automatic reports) and announcements to opted-in groups |
| Must     | Website: Landing, Verify, Check, Doctor, Docs, error pages                                                          |
| Must     | 3 contract templates deployed on testnet, docs, README, CI, ME run records                                          |
| Should   | Live demo poll at /demo/poll                                                                                        |
| Should   | Templates page with deploy from the browser                                                                         |
| Should   | 4th template                                                                                                        |
| Should   | Signals 3: chain alerts (/watch for an address, new ME IDs, deploys, transfers above an amount)                     |
| Should   | Rendered 3D hero on Landing (fallback: blueprint line drawing)                                                      |
| Could    | Signals settings page on the website                                                                                |
| Could    | React hook package @shipyard-me/react (useMeId)                                                                     |
| Could    | Mainnet read support for Check and the Rust kit, if day-1 checks confirm ME ID lookups on mainnet                   |
| Won't    | Full chain firehose to Telegram, RollApp launching, fine-tuning a model, mainnet deploys, any paid service          |

## Architecture

Every surface goes through one SDK and one Doctor API, so a fix in one place reaches the website, CLI, MCP server and bot at once.

<img src="media/image1.png" style="width:6in;height:3.84821in" alt="Shipyard architecture · 3 layers" />

Shipyard architecture · 3 layers

Only two things write to the chain: developers deploying their own contracts, and the attester's relayer submitting proofs so users need no MEC. Network constants and module layout are in the Project Spec.

## Requirements by component

Each requirement has an ID that becomes a GitHub issue. "Done when" is the test that closes the issue; a requirement is not done because the code exists.

### ME ID Kit for Rust (Dave)

| ID      | Requirement                                                                                                                    | Done when                                                                                  |
|---------|--------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|
| RUST-01 | Crate builds on Rust 1.78 with cosmwasm-std 1.5.x; zeroize pinned to 1.8.1 and base64ct to 1.6.0                               | cargo build --target wasm32-unknown-unknown and wasm-opt -Oz --signext-lowering pass in CI |
| RUST-02 | me_id(q, addr) reads /metaearth.did.Query/Did and returns DID, address, status, level and sub-account                          | A test contract on ME testnet returns a real ME ID; transaction recorded                   |
| RUST-03 | require_me_id(q, addr, min_level) returns typed errors: not found (did code 111), inactive, level too low (with have and need) | A unit test per error, and each case called once on testnet                                |
| RUST-04 | A sub-account resolves to its main ME ID                                                                                       | Test with a real sub-account, or a mock if none exists on testnet                          |
| RUST-05 | fixed_deposits(q, addr) and require_bond(q, addr, min_umec, until) read /metaearth.wstaking.Query/FixedDeposit                 | Works against the response format confirmed on day 1                                       |
| RUST-06 | region(q, region_id) reads /metaearth.wstaking.Query/Region                                                                    | Unit test plus one testnet call                                                            |
| RUST-07 | MockMeQuerier for cw-multi-test, so developers test without a chain                                                            | The example contract's tests pass offline                                                  |
| RUST-08 | Example contract, rustdoc on every public item, v0.1 on crates.io                                                              | Published by Dec 12                                                                        |

### ME ID Kit for Solidity (Dave)

| ID     | Requirement                                                                                                                                                                | Done when                                                                          |
|--------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|
| SOL-01 | MeIdAttestation struct (subject, DID hash, level, issued at, expires at, nonce) under the EIP-712 domain "Shipyard MeIdRegistry", version 1, chain ID and registry address | Typed-data hash matches the attester's in a cross-test                             |
| SOL-02 | MeIdRegistry.submit(att, sigs) accepts only 2 or more distinct allowed attesters, an unexpired proof, an unused nonce; stores level, DID hash and expiry; emits an event   | Foundry tests for replay, expiry, duplicate signer, unknown signer, wrong chain ID |
| SOL-03 | levelOf, isVerified(addr, minLevel), didOf; revoke and attester rotation need 2 of 3 attesters                                                                             | Tests for each, including a revoked proof failing isVerified                       |
| SOL-04 | MeIdGated with onlyMeId(minLevel), withMeId(att, sigs, minLevel) (submit and check in one transaction) and oneHumanOneSeat(didHash)                                        | The poll template blocks a second wallet with the same DID                         |
| SOL-05 | Compiles for the EVM version confirmed on day 1 (Paris if testnet rejects PUSH0)                                                                                           | Registry test coverage of 95% or more in CI                                        |
| SOL-06 | Registry deployed on ME testnet (EVM chain 400)                                                                                                                            | Address and deploy transaction in the README                                       |
| SOL-07 | @shipyard-me/contracts v0.1 on npm                                                                                                                                         | Published by Dec 12                                                                |

### Attester service (Dave)

| ID     | Requirement                                                                                                                                                                       | Done when                                                 |
|--------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------|
| ATT-01 | POST /attest {address, proof} resolves sub-accounts, reads the ME ID from the Hub, checks it is active and at the asked level, and returns an EIP-712 signature valid for 30 days | Real testnet ME ID gets a proof the registry accepts      |
| ATT-02 | Proof of ownership in three ways: MetaMask personal_sign, Keplr signArbitrary, and for ME Pass a micro-transfer with a one-time memo code, watched for 10 minutes                 | All three paths pass end to end with real wallets         |
| ATT-03 | Three signers on three hosts each read the chain on their own; the website collects 2 signatures and a relayer wallet (funded with testnet MEC) submits to the registry           | Killing any one signer still produces a valid proof       |
| ATT-04 | Rate limits per address and IP; no personal data stored, only addresses and transaction hashes in logs                                                                            | Load test of 100 requests stays within limits; log review |
| ATT-05 | /health on each signer, used by the website's "signer down" state                                                                                                                 | Website shows the right state when a signer is off        |

### SDK and CLI (shared)

| ID     | Owner   | Requirement                                                                                                                                            | Done when                                                    |
|--------|---------|--------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------|
| CLI-01 | Dave    | @shipyard-me/sdk in TypeScript: chain client (REST, RPC, EVM), address conversion, MEC and umec conversion at 8 decimals, ME ID reads, attest client   | Unit tests plus integration tests against testnet in CI      |
| CLI-02 | Patrick | npx create-me-app \<name\> --template \<t\> --lang rust\|solidity with prompts; writes a project with pinned toolchain, .env.example, tests and README | Every generated template compiles and passes its tests in CI |
| CLI-03 | Dave    | shipyard meid, balance, tx, convert                                                                                                                    | Correct output for real testnet values; --json flag on each  |
| CLI-04 | Dave    | shipyard compile, test, deploy. Deploy refuses mainnet, refuses when tests fail, asks to confirm, and writes deployments.json                          | Deploys each template to testnet; refusal cases tested       |
| CLI-05 | Dave    | shipyard attest \<address\>                                                                                                                            | Produces a proof the registry accepts                        |
| CLI-06 | Patrick | shipyard doctor "\<error\>", and an offer to run Doctor when any command fails                                                                         | Returns the same answer as the website                       |
| CLI-07 | Patrick | shipyard login --telegram, notify, announce --group; automatic reports after deploy, test and attest when linked                                       | Messages arrive in Telegram within 5 seconds                 |
| CLI-08 | Patrick | Help text, config file, clear errors, colour output that turns off in CI                                                                               | CI runs the CLI on Linux, macOS and Windows                  |

### MCP server (Dave builds, Patrick tests and documents)

| ID     | Requirement                                                                                                                                                                            | Done when                                                                                                           |
|--------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------|
| MCP-01 | shipyard-mcp stdio server with 12 tools: me_id_lookup, get_balance, get_tx, chain_query, convert_address, list_templates, scaffold_project, compile, run_tests, deploy, attest, doctor | Each tool has a JSON schema and a test                                                                              |
| MCP-02 | deploy refuses mainnet, refuses when tests fail, and needs an explicit confirm argument                                                                                                | Refusal cases tested                                                                                                |
| MCP-03 | Works in Claude Code (claude mcp add) and Cursor                                                                                                                                       | A recorded session where an agent scaffolds the poll, tests it and deploys it to testnet, saved as an ME run record |
| MCP-04 | Short outputs with explorer links; failed calls suggest a Doctor check                                                                                                                 | Reviewed in the recorded session                                                                                    |

### Doctor (shared)

| ID     | Owner   | Requirement                                                                                                                                                                                                                                                                                                             | Done when                                                   |
|--------|---------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------|
| DOC-01 | Dave    | Rules engine with 19 rules: MAINNET_PORT, DECIMALS, KEY_PATH, PREFIX, CHAIN_ID, HTTP_RPC, STARGATE_OFF, QUERY_NOT_ALLOWED, DID_NOT_FOUND, DID_INACTIVE, RUST_EDITION, SIGNEXT, CRATE_NAMES, EVM_TARGET, GAS_PRICE, FAUCET, SOLIDITY_ME_ID, ADDRESS_CONVERT, NO_TEST_ME_ID. Each has a match, cause, fix and source link | One test per rule                                           |
| DOC-02 | Patrick | Knowledge index of me-hub, ME's ethermint fork, me-docs, the JS and Python SDKs, openroll and our casebook; Postgres full-text search (embeddings optional); nightly rebuild by a GitHub Actions schedule                                                                                                               | Search returns the right file for 10 sample questions       |
| DOC-03 | Dave    | Read-only chain tools: transaction lookup, chain parameters, ME ID lookup, node info                                                                                                                                                                                                                                    | Each returns live testnet data                              |
| DOC-04 | Patrick | Answer service: rules first, then search, then Groq openai/gpt-oss-120b (fallback llama-3.3-70b-versatile). Answers only from retrieved sources, cites file paths, and says "not sure" when sources are thin. Returns cause, fix steps, sources, chain facts and the rule if one matched                                | Reviewed on the test set; no uncited claims                 |
| DOC-05 | Patrick | Stays inside Groq's free tier (30 requests a minute, 1,000 a day, 200,000 tokens a day): cache answers by error hash, rule matches skip the AI, a "busy" response when limits hit                                                                                                                                       | A 1,000-request day simulation stays within limits          |
| DOC-06 | Dave    | 30-case test set of real ME errors with expected answers, and an eval script                                                                                                                                                                                                                                            | Score of 24 or more out of 30, printed in the README        |
| DOC-07 | Patrick | POST /diagnose API used by the website, CLI, MCP server and bot                                                                                                                                                                                                                                                         | All four surfaces return the same answer for the same error |

### Telegram bot (Patrick)

Built with grammY. A Telegram account is linked to a wallet once, through the website, and the link is reused in every group.

| ID     | Requirement                                                                                                                                                                                                                                          | Done when                                                        |
|--------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------|
| BOT-01 | ME ID Gate: when someone asks to join a gated group, the bot DMs them a button to /verify?tg=\<token\>. After they prove their wallet, the bot approves the request if the ME ID meets the group's level, and declines it after 10 minutes otherwise | Tested in a real group with a verified and an unverified account |
| BOT-02 | One ME ID, one seat per group: a second Telegram account with the same DID is declined                                                                                                                                                               | Tested with two accounts on one ME ID                            |
| BOT-03 | Admin commands: /gate on, /gate off, /gate level 1\|2, /allow, /status                                                                                                                                                                               | Only group admins can run them                                   |
| BOT-04 | Developer commands: /meid \<address\>, /doctor \<error\>, /tx \<hash\>, /deploy (latest deploy report of the linked project)                                                                                                                         | Each returns the same data as the CLI                            |
| BOT-05 | /link \<code\> pairs a Telegram account with the CLI                                                                                                                                                                                                 | Pairing works and expires after 10 minutes if unused             |

### Signals (Patrick)

| ID     | Priority | Requirement                                                                                                                                            | Done when                                      |
|--------|----------|--------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------|
| SIG-01 | Must     | Terminal to bot: shipyard notify "\<text\>" and automatic deploy, test and attest reports to the linked account                                        | Report arrives within 5 seconds of the command |
| SIG-02 | Must     | Announcements: a group admin runs /allow; the developer posts with shipyard announce --group \<name\>; at most 1 post a minute per group               | Posts only reach groups that allowed it        |
| SIG-03 | Should   | Chain alerts: a worker follows new ME Hub blocks and EVM logs; /watch \<address\>, /watch meid, /watch deploys, /watch transfers \<min MEC\>, /unwatch | Alerts arrive within 30 seconds of the block   |
| SIG-04 | Must     | A send queue that respects Telegram limits (about 30 messages a second overall, 20 a minute per group)                                                 | A burst of 200 alerts sends without errors     |

### Website (Patrick builds, Dave reviews)

Every page follows the [Design Brief](https://claude.ai/artifact/UY3P9kcm31sSxpCWqz2uyB) and the Claude Design boards.

| ID     | Priority | Requirement                                                                                                                                           | Done when                                                     |
|--------|----------|-------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------|
| WEB-01 | Must     | Next.js app on Vercel; design tokens, theme toggle, floating nav, footer and the 16 shared components                                                 | Matches the System board in both themes                       |
| WEB-02 | Must     | Landing with every section and live counters from a /api/stats endpoint (registry events, attester and Doctor counts, bot groups)                     | Counters show real numbers                                    |
| WEB-03 | Must     | Verify: all 6 steps, three wallets, developer view, the app, min and return link parameters, every state in the brief (Dave wires the attester calls) | A phone user finishes in under 60 seconds                     |
| WEB-04 | Must     | Check: Hub ME ID lookup, registry status, shareable /check/\<address\>                                                                                | Correct for active, inactive, missing and sub-account wallets |
| WEB-05 | Must     | Doctor page on POST /diagnose with all states                                                                                                         | Answers match the CLI                                         |
| WEB-06 | Must     | Docs in MDX with sidebar, search and the 13 sections                                                                                                  | Every page filled, no placeholders                            |
| WEB-07 | Must     | Error pages and the four toasts                                                                                                                       | Each state reachable                                          |
| WEB-08 | Should   | Live demo poll at /demo/poll                                                                                                                          | A second wallet with the same ME ID is blocked on screen      |
| WEB-09 | Should   | Templates page with MetaMask deploy                                                                                                                   | Deploys a template to testnet from the browser                |
| WEB-10 | Should   | Scroll hero: rendered frames from Dave, or the blueprint fallback                                                                                     | Smooth on a mid-range phone; off under reduced motion         |
| WEB-11 | Could    | Signals settings page                                                                                                                                 | Same data as the bot commands                                 |
| WEB-12 | Must     | Quality: Lighthouse accessibility 90 or more on Landing, Verify and Check; every page works at 390 px                                                 | Lighthouse report saved in the repo                           |

### Contract templates (Dave writes, Patrick wires into create-me-app)

| ID     | Priority | Template                                      | Language          | Done when                       |
|--------|----------|-----------------------------------------------|-------------------|---------------------------------|
| TPL-01 | Must     | ME ID membership                              | Rust and Solidity | Tests pass; deployed on testnet |
| TPL-02 | Must     | One-person-one-vote poll (also the live demo) | Solidity          | Tests pass; deployed on testnet |
| TPL-03 | Must     | Escrow with ME ID on both sides               | Rust              | Tests pass; deployed on testnet |
| TPL-04 | Should   | Savings circle with a fixed-deposit bond      | Rust              | Tests pass; deployed on testnet |

### Docs and repo (both)

| ID      | Requirement                                                                                                                                                                                                                    | Done when                                                              |
|---------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|
| DOCS-01 | README covers everything without a screen: MCP setup for Claude Code and Cursor, every CLI command, bot and Signals setup, attester API, npm and crate install with a short example each, how to run Doctor and its test score | Patrick can set everything up from the README alone on a clean machine |
| DOCS-02 | Docs site pages per the Design Brief, each written by whoever built the part                                                                                                                                                   | All 13 sections filled                                                 |
| DOCS-03 | LICENSE (MIT), CHANGELOG, CONTRIBUTING, SECURITY, architecture diagram in the repo                                                                                                                                             | Files present on main                                                  |

## Day by day plan

Eleven working days, Dec 7 to Dec 17. v0.1 goes public on Dec 12 so real developers can use it for 5 days before the freeze; Dec 15 is the scope gate and Dec 17 is the freeze. The end-of-day check is what both of you confirm at the 9 PM sync.

| Date       | Dave                                                                                                                                        | Patrick                                                                                                                                       | End-of-day check                                                             |
|------------|---------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|
| Mon Dec 7  | Day-1 checks (see that section); reserve npm and crate names; RUST-01, RUST-02                                                              | Monorepo (pnpm workspaces, Cargo workspace, Foundry), Vercel, Supabase and bot hosting accounts; bot skeleton online; WEB-01 tokens and theme | A testnet contract reads a real ME ID                                        |
| Tue Dec 8  | RUST-03 to RUST-07; start CLI-01 SDK                                                                                                        | WEB-01 shared components; BOT-03; start DOC-02 ingestion                                                                                      | Rust kit tests green in CI; bot answers in a group                           |
| Wed Dec 9  | RUST-08 example contract; SOL-01, SOL-02                                                                                                    | WEB-02 Landing (static parts); DOC-02 index done; WEB-04 Check on the SDK                                                                     | Registry tests pass; Check shows a real ME ID                                |
| Thu Dec 10 | SOL-03 to SOL-05; ATT-01 with one signer; finish CLI-01                                                                                     | CLI-02 create-me-app shell; DOC-04 answer service                                                                                             | First proof accepted by the registry on testnet                              |
| Fri Dec 11 | ATT-02, ATT-03 (three signers live); SOL-06 registry deployed; TPL-01, TPL-02                                                               | WEB-03 Verify with Dave; BOT-01 gate using the Verify tg token                                                                                | Verify works end to end with MetaMask on testnet                             |
| Sat Dec 12 | CLI-03, CLI-04, CLI-05; TPL-03; publish v0.1 (RUST-08, SOL-07, SDK, CLI)                                                                    | BOT-01, BOT-02, BOT-05; CLI-07 linking; DOC-07 API; WEB-05 Doctor page                                                                        | **v0.1 public.** Post in ME Discord and Telegram; ask 5 developers to try it |
| Sun Dec 13 | MCP-01, MCP-02; DOC-01 rules; DOC-03 chain tools                                                                                            | SIG-01, SIG-02, SIG-04; CLI-06, CLI-08                                                                                                        | Claude Code scaffolds and tests a project through shipyard-mcp               |
| Mon Dec 14 | DOC-06 test set and eval; MCP-03 recorded session; TPL-04                                                                                   | WEB-06 Docs; WEB-08 demo poll; BOT-04                                                                                                         | Doctor score measured; demo poll blocks a second wallet                      |
| Tue Dec 15 | Hero frames or switch to the fallback; CI coverage and OS matrix; fix Doctor misses; write own docs pages                                   | SIG-03 chain alerts; WEB-09 Templates; /api/stats live counters                                                                               | **Scope gate:** every Must closed, or cut Should items now                   |
| Wed Dec 16 | Bug bash together: phones, a clean machine install, every state in the Design Brief; WEB-07, WEB-12; DOCS-01 README; collect ME run records | Same bug bash; fix list split by owner                                                                                                        | Zero open Must issues                                                        |
| Thu Dec 17 | Full testnet run-through of every feature, recorded; v0.2 release and tag; evidence folder complete                                         | Same run-through; final deploys; draft the video script                                                                                       | **Freeze.** The definition of done checklist is all ticked                   |

**Adoption, Dec 12 to 17:** each day, one of you answers ME developer questions in Discord and Telegram, points people to Doctor, and logs who tried Shipyard (with permission) for the submission.

## Testing, CI and ME run records

Every claim in the submission is backed by a test in CI or a transaction on ME testnet. The submission asks for ME run records, so they are collected from day 1, not on Dec 17.

| Layer        | Tests                                                                                | Runs                            |
|--------------|--------------------------------------------------------------------------------------|---------------------------------|
| Rust kit     | Unit tests, cw-multi-test with MockMeQuerier, wasm build and size check              | Every PR                        |
| Solidity kit | Foundry unit and fuzz tests; registry coverage 95% or more                           | Every PR                        |
| Attester     | Unit tests; cross-test that its typed-data hash matches the contract                 | Every PR                        |
| SDK and CLI  | Unit tests; CLI on Linux, macOS and Windows; every template generated and tested     | Every PR                        |
| MCP server   | One test per tool; refusal cases for deploy                                          | Every PR                        |
| Doctor       | One test per rule; the 30-case eval                                                  | Rules on every PR; eval nightly |
| Bot          | Command handlers with a mocked Telegram API                                          | Every PR                        |
| Website      | Type check, build, Playwright smoke test for Verify and Check, Lighthouse on 3 pages | Every PR and Vercel preview     |
| Testnet      | Nightly job that reads an ME ID, issues a proof and calls a gated contract           | Nightly, Dec 11 onward          |

**Secrets:** signer keys, the relayer key, the bot token and the Groq key live only in host environment settings and GitHub secrets. Testnet keys only; no key ever holds mainnet funds.

### ME run records

The repo has an evidence/ folder with one file per record: date, what ran, the transaction hash and explorer link, and a screenshot or terminal log.

- [ ] ME ID read by a Rust contract on testnet

- [ ] Each Rust kit error case on testnet

- [ ] Registry deployed; first proof accepted

- [ ] Proof via MetaMask, Keplr and ME Pass micro-transfer

- [ ] Each template deployed and called

- [ ] Poll: one vote accepted, same-DID second wallet rejected

- [ ] MCP session: agent scaffolds, tests and deploys

- [ ] Telegram gate approves a verified user and declines an unverified one

- [ ] Signals: deploy report and group announcement

- [ ] Doctor eval score report

## After the build: video and submission

No new features after Dec 17; Dec 18 to 21 is only for the video, the write-up and submitting a day early.

| Date       | Work                                                     | Owner                             |
|------------|----------------------------------------------------------|-----------------------------------|
| Fri Dec 18 | Final video script and shot list; record screen captures | Dave (script), Patrick (captures) |
| Sat Dec 19 | Record voiceover in English; edit to 3 to 5 minutes      | Dave                              |
| Sun Dec 20 | Write the description; fill the form; **submit**         | Both                              |
| Mon Dec 21 | Buffer only. Deadline 4:59 PM Lagos (15:59 UTC)          | Both                              |

**Video outline (about 4 minutes):**

1.  The problem in 20 seconds: the traps that break a first ME app.

2.  Verify on a phone, then the poll blocking a second wallet of the same person.

3.  A Rust contract gated by ME ID with one line.

4.  Claude Code building and deploying through the MCP server.

5.  Doctor fixing a real error with sources.

6.  The Telegram gate and a deploy report arriving.

7.  Proof: CI, test score, run records, v0.1 users. Close on the roadmap.

**Submission must include:** project description, GitHub repo, the video, the demo link (the website), and the ME run records.

## Risks and cut order

The biggest risks are on Dave's side: the attester has the most moving parts, and the hero competes with the kits for his time. Each risk has a trigger date, so the decision is made early instead of on Dec 16.

| Risk                                                 | Trigger                        | Response                                                                      |
|------------------------------------------------------|--------------------------------|-------------------------------------------------------------------------------|
| Testnet EVM rejects PUSH0 or the EVM host is unclear | Day-1 checks, Dec 7            | Compile for Paris; ask in ME Discord for the host while building the Rust kit |
| ME ID reads fail from contracts in some cases        | Dec 7                          | Fall back to the query paths Leash ID uses successfully; document limits      |
| ME Pass micro-transfer path is slow or flaky         | Not working by Dec 11          | Ship MetaMask and Keplr first; ME Pass path follows by Dec 13                 |
| Free hosts sleep and slow the first request          | Any cold start over 10 seconds | Ping services every 10 minutes from a GitHub Actions schedule                 |
| Groq free limits hit during judging                  | "Busy" seen in testing         | Cache answers, widen rule coverage, fall back to the smaller model            |
| Telegram limits drop alerts                          | SIG-04 test fails              | Queue with backoff; cut SIG-03 before touching SIG-01 or SIG-02               |
| Too little time                                      | Any Must still open on Dec 15  | Cut in the order below                                                        |
| A teammate is unavailable for a day                  | Same day                       | The other takes their Must items; plan shifts one day into Dec 16             |

**Cut order, first to last:**

1.  Signals settings page (WEB-11)

2.  React hook package

3.  Mainnet read support

4.  4th template (TPL-04)

5.  Rendered 3D hero: switch to the blueprint fallback

6.  Templates page deploy button (keep the gallery)

7.  Chain alerts (SIG-03)

Nothing marked Must is cut. If a Must slips, Dec 16 absorbs it.

## Day-1 checks and decisions

These are settled on Dec 7 before the first line of kit code, because several requirements depend on the answers.

**Checks (Dec 7 morning):**

- [ ] Dave: deploy a tiny contract using PUSH0 to ME testnet EVM; if it fails, all Solidity targets Paris

- [ ] Dave: find and confirm the testnet EVM HTTPS endpoint (the beta-hub-8545 host)

- [ ] Dave: confirm ME ID lookups work on mainnet Hub port 11317 (decides the mainnet Could item)

- [ ] Dave: capture real FixedDeposit and Region query responses from testnet

- [ ] Dave: confirm the crate name and the npm scope @shipyard-me, create-me-app and shipyard-mcp are free, and reserve them

- [ ] Patrick: create the Telegram bot and confirm its username

- [ ] Both: claim testnet MEC from the faucet for the relayer and each signer wallet; confirm each has a testnet ME ID for testing

**Decisions already made:**

| Decision                          | Choice                                                                  |
|-----------------------------------|-------------------------------------------------------------------------|
| Proof lifetime                    | 30 days, then renew on Verify                                           |
| Who pays the registry transaction | Shipyard's relayer wallet, so users need no MEC                         |
| Signer threshold                  | 2 of 3, on three different hosts                                        |
| Doctor model                      | openai/gpt-oss-120b on Groq, fallback llama-3.3-70b-versatile           |
| Licence                           | MIT                                                                     |
| Website domain                    | Free Vercel address unless a domain is free to get                      |
| KYC                               | Face verification only for now; full document KYC only if Shipyard wins |

## Definition of done

Shipyard is complete on Dec 17 when every box below is ticked. Both of you tick it together at the freeze.

- [ ] Every Must requirement in this PRD is closed with its "done when" test met

- [ ] Rust kit, Solidity kit, SDK, CLI and MCP server published as v0.2

- [ ] Registry and 3 or more templates deployed on ME testnet, addresses in the README

- [ ] Verify works with MetaMask, Keplr and ME Pass, under 60 seconds on a phone

- [ ] Telegram gate, developer commands and Signals 1 and 2 live in a real group

- [ ] Doctor scores 24 or more of 30, shown in the README

- [ ] Website live with no mock data; every state in the Design Brief reachable

- [ ] CI green on main; nightly testnet job green

- [ ] README covers every feature without a screen; docs site complete

- [ ] evidence/ holds every ME run record

- [ ] At least 5 developers outside the team have tried Shipyard

- [ ] Total spent: zero
