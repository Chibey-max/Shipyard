# Findings from ME's source code

Verified on Dec 7, 2026 against `openmetaearth/me-hub` (`main`). These override the spec and PRD where they differ.

## 1. The fixed deposit query path is `FixedDepositForSctPrompt`

ME Hub's Stargate allow list (`app/keepers/wasm_me_query.go`) is exactly:

| Path | Request | Response |
| --- | --- | --- |
| `/metaearth.did.Query/Did` | `QueryDid { address }` | `QueryDidResponse { info: DidInfo }` |
| `/metaearth.wstaking.Query/FixedDepositForSctPrompt` | `QueryGetFixedDepositRequest { address, id }` | `QueryGetFixedDepositResponse { FixedDeposit }` |
| `/metaearth.wstaking.Query/Region` | `QueryRegionRequest { regionId }` | `QueryRegionResponse { region }` |

The spec said `/metaearth.wstaking.Query/FixedDeposit`; that path is not allowed.

**Effect:** a contract reads ONE fixed deposit by owner and ID. It cannot list an address's deposits.
So the Rust kit API is `fixed_deposit(q, addr, id)` and `require_bond(q, addr, id, min_umec, until)`.
Frontends and the SDK find a user's deposit IDs off-chain with REST:
`GET /metaearth/wstaking/fixed_deposit_by_acct/{account}/{ALL_STATE|NOT_EXPIRED|EXPIRED}`.

## 2. The ME ID query does not resolve sub-accounts

`Keeper.Did` looks up `GetDID(addr)` for the main address only. Sub-accounts are stored in a separate
map that the allowed query never reads. Querying a sub-account returns "DID not found".

**Effect:** RUST-04 is met with `require_me_id_via_main(q, api, main, sender, min_level)`: the caller names
the main address, the kit checks its ME ID and that its `sub_account` equals the sender (bech32 or 0x hex).
The attester (ATT-01) can resolve sub-accounts off-chain before signing.

## 3. Response encoding and the not-found error

- ME Hub runs wasmd v0.43.0 / wasmvm v1.4.1. `AcceptListStargateQuerier` returns proto-JSON
  (enum names such as `KYC_LEVEL_ONE`, `DID_STATUS_ACTIVE`; 64-bit ints as strings; proto field names
  such as `kycLevel`, `sub_account`, `FixedDeposit`). The kit also accepts raw protobuf.
- `ErrDidNotFound` is registered as module `did`, code 111. wasmd redacts module errors, so a contract
  sees `codespace: did, code: 111`.
- `KycLevel` goes up to `KYC_LEVEL_FIVE`; `DidInfo.regionId` is marked unused in the proto.

## 4. npm name `create-me-app` is taken

`create-me-app` on npm is an unrelated MongoDB/Express starter (v1.0.3). Free names checked Dec 7:
`create-me-dapp`, `shipyard-mcp`, scope `@shipyard-me` (needs an npm org, free for public packages),
crate `shipyard-me-id`. **Decided (Dave, Dec 7):** the scaffolder ships as `create-me-dapp`
(`npx create-me-dapp my-app`). Every PRD and site mention of `create-me-app` means `create-me-dapp`.
The `shipyard` CLI help and hints already use the new name.

## 5. Day-1 checks (run Dec 7, 2026)

Run from Dave's machine; output in `evidence/day1-checks.txt`. 7 of 8 pass. The one failure is the
expected answer to a question: chain 400 rejects PUSH0 (`invalid opcode: PUSH0`), so Solidity stays
on `evm_version = "paris"`. EVM RPC host `beta-hub-8545.explorer-testnet.me` answers with chain ID 400.
Mainnet ME ID lookups work on port 11317.

## 6. ME testnet REST and RPC, as they really answer (Dec 7, 2026)

Checked live while running the SDK, CLI, MCP and Doctor testnet suites.

- **User-Agent required.** The `*.explorer-testnet.me` gateways answer `403 Forbidden` to any request
  without a `User-Agent` header. ethers sends none in Node, so `JsonRpcProvider` failed against the
  EVM RPC. Fixed with `evmProvider()` in the SDK (used by `EvmClient` and `shipyard deploy`) and a
  `FetchRequest` with a User-Agent in the attester relayer. Node's `fetch` sends `node`, which passes.
- **ME ID over REST.** `/metaearth/did/did?address=` returns proto-JSON: `kycLevel: "KYC_LEVEL_TWO"`,
  `status: "DID_STATUS_ACTIVE"`, `sub_account`, `regionId`. No ME ID is
  `HTTP 500 {"code":2,"message":"codespace did code 111: DID not found"}`. A bad checksum is
  `HTTP 400 {"code":3,...}`. The SDK and attester parsers already handle this.
- **Listing ME IDs and deposits.** `/metaearth/did/did_infos` and `/metaearth/wstaking/fixed_deposit`
  page through all of them. Regions are `/metaearth/wstaking/all-region` (`{"region":[...]}`) and
  `/metaearth/wstaking/region/{regionId}`; `/metaearth/wstaking/region` is `501 Not Implemented`.
- **Fixed deposits by account** answer `{"FixedDeposit":[{id, account, principal{denom,amount},
  interest, start_time, end_time, term, rate}]}`. The SDK parser already accepts the `FixedDeposit` key.
- **Tx search.** The node runs Cosmos SDK 0.47: `events=` works, `query=` is refused with
  `must declare at least one event to search`. Combining `transfer.recipient` with `message.sender`
  returns **no results** even when both match on their own; `transfer.recipient` with
  `transfer.sender` works. The attester's ME Pass transfer proof now searches on `transfer.sender`.
- **EVM balances are 18 decimals.** `eth_getBalance` for an account with 393460151 umec returns
  3934601510000000000: umec times 10^10. Divide by 10^18 for MEC on the EVM side.
- **Explorer links.** The explorer is a single-page app routed as `/en_US/transactions/<HASH>?netType=hub`
  and `/en_US/accountDetails/<me1>`. Its search only takes 64-hex Cosmos hashes and me1 addresses.
  The SDK's `explorerTx` and `explorerAddress` now build these.
- **Mainnet port 1317** on 118.175.0.247 is a different chain, `gc_20-1`, with prefix `gc`: an me1
  address there fails with `invalid Bech32 prefix; expected gc, got me`. Use 11317.
- **Slow reads.** An ME ID read takes about 4 seconds and now and then passes 10. SDK reads now get
  15 seconds and one retry.
