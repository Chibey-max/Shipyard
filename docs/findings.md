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

## 5. Day-1 checks still to run locally

The cloud build machine cannot reach ME testnet (egress allow list). Run `node scripts/day1-checks.mjs <me1-with-ME-ID>`
on your own machine for: PUSH0 support, the EVM RPC host, mainnet ME ID lookups on 11317, and real
FixedDeposit and Region responses. Save the output to `evidence/day1-checks.txt`.
