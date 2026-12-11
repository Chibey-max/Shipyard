# ME run record: an AI agent scaffolds, tests and deploys the poll through shipyard-mcp (MCP-03, MCP-04)

Date: Dec 11 2026, 09:27 to 09:29 UTC. Network: ME testnet (`mechain_400-1`, EVM chain 400).

## Setup

- Client: Claude Code, in an empty folder, with the published `shipyard-mcp@0.1.0` from npm
  registered as a project server (`.mcp.json`):

  ```json
  { "mcpServers": { "shipyard": { "command": "npx", "args": ["-y", "shipyard-mcp@0.1.0"],
      "env": { "SHIPYARD_EVM_KEY": "${SHIPYARD_EVM_KEY}", "SHIPYARD_NETWORK": "testnet" } } } }
  ```

- The deploy key is the throwaway testnet deployer `0x43e5c98b19C9f0A5dFcAF45154282103C2eaF0a3`,
  read from the environment. It never appeared in the prompt, the files or the recording.
- `scaffold_project` ran the published `create-me-dapp@0.1.0`.
- The terminal was recorded with `script --log-timing`, and Claude Code saved its own transcript.

## Prompt

> Use the shipyard tools to scaffold the one-human-one-vote poll in Solidity as a project called
> me-poll, run its tests, and deploy it to ME testnet. Use the MeIdRegistry address from the
> project's .env.example, the question "Should Shipyard ship v0.1?", options yes and no, minimum
> level 1, and an end time 7 days from now. Ask me before deploying. After the deploy, check the
> transaction with get_tx and give me the explorer link.

## What the agent did

| Time (UTC) | Call | Result |
| --- | --- | --- |
| 09:28:00 | `scaffold_project` `{template: "poll", name: "me-poll", language: "solidity"}` | Project created; the tool returned the constructor shape `[registry, "question", ["yes","no"], minLevel, endsAt]` |
| 09:28:04 | Read `.env.example` | Found `ME_ID_REGISTRY=0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F` |
| 09:28:05 | `run_tests` | `forge test`: 11 of 11 passed |
| 09:28:19 | Asked the user | Showed network, contract and every constructor argument, and asked "Should I deploy with these exact settings?" |
| 09:28:48 | User: "yes, deploy it" | |
| 09:28:51 | `deploy` with `confirm: true` | Tests ran again, then deployed |
| 09:29:13 | `get_tx` | Code 0, block 5788440 |
| 09:29:18 | Answered | Address, both hashes, gas and the explorer link |

The agent only set `confirm: true` after the user said yes, as the server's instructions require.
In the rehearsal before this run (same package, `confirm` left out) the deploy refused with
`REFUSED_NO_CONFIRM` after the tests and build passed (MCP-02).

## Result on ME testnet

| | |
| --- | --- |
| Contract | `OneHumanOneVotePoll` at `0xDB0B0c8Ff79c650Ea35E2187954e2d82821fF206` |
| EVM tx | `0x6db239fda305cfa1dc8a993d17c201953fc23a338ed324745a89c56ae5336406` (status 1) |
| Cosmos tx | [`766EFD5FA28BDF048B8147471A58F80A3561FB30157BC3BCCF0783B667A4F49B`](https://www.explorer-testnet.me/en-US/transactions/766EFD5FA28BDF048B8147471A58F80A3561FB30157BC3BCCF0783B667A4F49B?netType=hub) |
| Block | 5788440 |
| Gas | 1,116,975 |
| Deployer | `0x43e5c98b19C9f0A5dFcAF45154282103C2eaF0a3` ([account](https://www.explorer-testnet.me/en-US/accountDetails/me1g0junzcee8c2th7273g4g2ppq0pw4u9raxaj6c)) |

Read back from the contract over `https://beta-hub-8545.explorer-testnet.me` after the run:

```
question()      "Should Shipyard ship v0.1?"
options()       ["yes", "no"]
minLevel()      1
endsAt()        1797586090   (Dec 18 2026)
meIdRegistry()  0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F
results()       [0, 0]
isOpen()        true
eth_getCode     4270 bytes
```

## Output review (MCP-04)

- Every call returned a short result with the data the agent needed for its next step. `deploy` and
  `get_tx` returned the explorer link.
- The agent mixed up one thing: it saw only `.env.example` in the project and warned that a key
  might be missing, though the server already had `SHIPYARD_EVM_KEY`. The deploy refusal
  could name the deployer address so the agent knows a key is loaded.
- **Broken link found in this run.** The explorer link from 0.1.0 used `/en_US/...`, which the
  explorer stopped serving on Dec 11 (it now routes `/en-US/...`; see `docs/findings.md`). The SDK,
  CLI, MCP server and Doctor 0.1.1 build the new form; the link in the table above is the fixed one.
