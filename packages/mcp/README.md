# shipyard-mcp

An MCP server that lets Claude Code, Cursor and other AI coding agents build on ME Network testnet
(MCP-01, MCP-02, MCP-04). Every tool wraps the Shipyard SDK and the `shipyard` CLI commands.

## Setup

Claude Code:

```
claude mcp add shipyard -- npx shipyard-mcp
```

Cursor and other clients:

```json
{ "mcpServers": { "shipyard": { "command": "npx", "args": ["shipyard-mcp"] } } }
```

Environment variables (all optional; set them in the client's `env` block):

| Variable | Used by |
| --- | --- |
| `SHIPYARD_EVM_KEY` | `deploy` (Solidity) and `attest` for a 0x wallet. Use a throwaway testnet key. |
| `SHIPYARD_MNEMONIC` | `deploy` (CosmWasm) and `attest` for a me1 wallet. Testnet only. |
| `SHIPYARD_SIGNERS` | `attest`: the three attester URLs, comma-separated. |
| `SHIPYARD_RELAYER` | `attest` with `relay: true`. Default: the first signer. |
| `SHIPYARD_DOCTOR_URL` | `doctor`: the Doctor API, asked only for errors no rule knows (default https://shipyard-doctor.onrender.com; `off` keeps Doctor offline). Known traps are answered offline by the 21 rules. |
| `SHIPYARD_NETWORK` | Default network for reads (`testnet`). |

## Tools

| Tool | What it does |
| --- | --- |
| `me_id_lookup` | Level, status, DID, DID hash and linked sub-account for a me1 or 0x address |
| `get_balance` | Balance in MEC (8 decimals) |
| `get_tx` | Transaction result and explorer link |
| `chain_query` | GET an allow-listed ME Hub REST path |
| `convert_address` | me1 to 0x and back |
| `list_templates` | The four tested templates |
| `scaffold_project` | Runs `create-me-dapp` with the template, language and name |
| `compile` | `forge build`, or the wasm build with `wasm-opt --signext-lowering` |
| `run_tests` | `forge test` or `cargo test` |
| `deploy` | Testnet only. Refuses mainnet, refuses when tests fail, and needs `confirm: true` |
| `attest` | A 2 of 3 ME ID attestation, by wallet signature or a tiny MEC transfer |
| `doctor` | Cause, fix, evidence and sources for an ME error or a project folder |

Resources: `shipyard://network` (chain IDs, endpoints, decimals, fees) and `shipyard://traps`.

### Safety

- `deploy` never runs on mainnet and never runs when the project's tests fail.
- Without `confirm: true` it stops after tests and the build, and tells the agent to ask the user.
- The server instructions tell the agent to set `confirm: true` only after the user approves that exact deploy.

### Outputs

- Outputs are short text with explorer links, and full data goes in `structuredContent`.
- A failed call ends with a suggested `doctor` call.
- An `attest` by transfer returns `pending` with the amount, memo and a `session`. The agent shows those to the user, then calls `attest` again with the same `session`.

## Example prompt

> Use shipyard to scaffold the one-human-one-vote poll, run its tests, and deploy it to ME testnet.
> Ask me before deploying.

## Tests

`pnpm --filter shipyard-mcp test`. This runs every tool through a real MCP client against the server in memory, plus a stdio smoke test from the bin.
