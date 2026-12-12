# @shipyard-me/sdk

TypeScript SDK for ME Network: chain client (REST, RPC, EVM), ME ID reads, address and MEC
conversion, and a client for Shipyard's 2 of 3 attesters. Used by the CLI, the MCP server, the
Telegram bot and the website.

```bash
npm install @shipyard-me/sdk
```

```ts
import { readMeId, meetsLevel, RestClient, TESTNET, convertAddress, mecToUmec, umecToMec } from "@shipyard-me/sdk";

const id = await readMeId("me1...");          // { status: "active" | "inactive" | "none", level, did, subAccount }
if (meetsLevel(id, 1)) console.log("verified person");

const { umec } = await new RestClient(TESTNET).balance("0x...");  // me1 or 0x
console.log(umecToMec(umec), "MEC");          // 8 decimals: 1 MEC = 100,000,000 umec
convertAddress("0x...");                      // { me1, evm }: the same 20 bytes
mecToUmec("0.5");                             // 50000000n, exact, refuses a 9th decimal
```

## What is in it

| Module | Exports |
| --- | --- |
| Networks | `TESTNET`, `MAINNET` (REST on port 11317, never 1317), `DENOM`, `DECIMALS = 8`, `HD_PATH` (coin type 118), fees, explorer links |
| Addresses | `toMe1`, `toEvm`, `convertAddress`, `sameAccount`, `isMe1`, `isEvmAddress` |
| Units | `mecToUmec`, `umecToMec`, `formatMec` |
| ME ID | `readMeId`, `meetsLevel`, `describeMeId`. Only ACTIVE counts; `did` code 111 is "none"; any other failure throws |
| REST | `RestClient`: `balance`, `tx`, `nodeInfo`, `latestHeight`, `chainParams`, `fixedDeposits`, `contractInfo`, `smartQuery`, and `query(path)` limited to read-only paths |
| RPC | `RpcClient`: `status`, `blockTime` |
| EVM | `EvmClient`: `chainId`, `balanceWei`, `isContract`, `receipt` |
| Attest | `AttestClient`: `session`, `health`, `challenge`, `attest` (2 of 3, sorted for the registry), `relay` |

## Attest

```ts
const client = new AttestClient(["https://signer-a", "https://signer-b", "https://signer-c"]);
const { nonce, issuedAt } = AttestClient.session();
const { message } = await client.challenge(address, nonce, issuedAt);
const signature = await window.ethereum.request({ method: "personal_sign", params: [message, address] });
const proof = await client.attest({ address, nonce, issuedAt, proof: { type: "personal_sign", signature } });
const { txHash } = await client.relay(proof);   // the relayer pays; the user needs no MEC
```

A sub-account reads as "none" in `readMeId` because ME's ME ID query only answers for main
addresses (`docs/findings.md`). Pass `main` to `attest` for sub-accounts.

## Test

```bash
pnpm test                                        # unit tests, offline
SHIPYARD_TEST_ADDRESS=me1... pnpm test:testnet   # live ME testnet
```
