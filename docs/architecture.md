# Shipyard architecture

```mermaid
flowchart LR
  subgraph Dev["Developer and agent"]
    CLI["shipyard CLI"]
    MCP["shipyard-mcp<br/>(Claude Code, Cursor)"]
    SCF["create-me-dapp"]
  end

  subgraph Libs["Libraries"]
    SDK["@shipyard-me/sdk"]
    DOC["@shipyard-me/doctor<br/>21 rules, chain tools"]
    RUST["shipyard-me-id<br/>(CosmWasm)"]
    SOL["MeIdRegistry, MeIdGated<br/>(Solidity)"]
  end

  subgraph Att["Attesters (3 hosts)"]
    A1["signer A"]
    A2["signer B"]
    A3["signer C + relayer"]
  end

  subgraph ME["ME Network testnet"]
    HUB["ME Hub REST / RPC<br/>did, wstaking, bank"]
    WASM["CosmWasm contracts"]
    EVM["EVM chain 400"]
  end

  WEB["Website: Verify, Check, Doctor"]
  BOT["Telegram bot and Signals"]
  API["Doctor answer service"]

  CLI --> SDK
  MCP --> SDK
  MCP --> DOC
  CLI --> DOC
  SCF --> RUST
  SCF --> SOL
  SDK --> HUB
  SDK --> EVM
  DOC --> HUB
  RUST -- "Stargate query<br/>/metaearth.did.Query/Did" --> HUB
  WASM -. built with .-> RUST
  WEB --> SDK
  WEB --> A1
  WEB --> A2
  WEB --> A3
  A1 --> HUB
  A2 --> HUB
  A3 --> HUB
  A3 -- "submit(att, 2 sigs)" --> EVM
  EVM -. hosts .-> SOL
  BOT --> SDK
  BOT --> API
  API --> DOC
```

## Two ways to check an ME ID

**CosmWasm contracts** read the ME ID directly. ME Hub allows three Stargate query paths from
contracts (`docs/findings.md`, section 1): the ME ID, one fixed deposit, and a region.
`shipyard-me-id` wraps them, so a contract calls `require_me_id(&deps.querier, sender, KycLevel::One)`.

**Solidity contracts** cannot: ME's EVM has no access to the identity module. Instead:

1. The user proves they own a wallet (MetaMask `personal_sign`, Keplr `signArbitrary`, or an ME Pass micro-transfer).
2. Each of three attesters reads the ME ID from ME Hub on its own, checks it is active and at the asked level, and signs an EIP-712 `MeIdAttestation` (subject, DID hash, level, issued, expires, nonce).
3. Any 2 signatures go to `MeIdRegistry.submit`. A relayer pays the gas, so the user needs no MEC.
4. Contracts that extend `MeIdGated` use `onlyMeId(minLevel)` and `oneHumanOneSeat(didHash)`.

No single attester can vouch alone, and one attester going down does not stop verification.
Only the DID hash leaves an attester: no personal data is stored or sent on chain.

## Shared core

The SDK is the one place that talks to ME: endpoints, the 8-decimal MEC conversion, me1 and 0x
conversion, ME ID reads, and the attest client. The CLI, the MCP server, Doctor's chain tools, the
bot and the website all use it, so a fix to how ME answers lands everywhere at once.

Doctor's rules run in-process (CLI, MCP) and in Patrick's answer service, which tries rules first,
then search over ME's sources, then an AI model.
