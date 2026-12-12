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
- **Explorer links.** The explorer is a single-page app routed as `/en-US/transactions/<HASH>?netType=hub`
  and `/en-US/accountDetails/<me1>`. Its search only takes 64-hex Cosmos hashes and me1 addresses.
  The SDK's `explorerTx` and `explorerAddress` build these. On Dec 11 the explorer changed its
  language segment from `en_US` to `en-US`: old `/en_US/...` links now land on "Page Not Found".
  Checked in a browser with deploy tx `766EFD5F...F49B` and a me1 account page.
- **Mainnet port 1317** on 118.175.0.247 is a different chain, `gc_20-1`, with prefix `gc`: an me1
  address there fails with `invalid Bech32 prefix; expected gc, got me`. Use 11317.
- **Slow reads.** An ME ID read takes about 4 seconds and now and then passes 10. SDK reads now get
  15 seconds and one retry.

## 7. Deploying to ME testnet (Dec 8, 2026)

Found while deploying the registry, the poll and the CosmWasm templates.

- **No float instructions in wasm.** ME's wasmvm runs the Gatekeeper middleware: an upload with any
  float instruction fails with `Float operator detected: F64Load ... The use of floats is not
  supported`, even if the code never runs. Our kit linked float printing through serde: a custom
  `Visitor` that leaves serde's default type errors in place formats `de::Unexpected`, which includes
  `Unexpected::Float`. Overriding `visit_bool`, `visit_f64`, `visit_unit`, `visit_none`, `visit_seq`
  and `visit_map` with plain `E::custom` messages removed every float instruction. Pinning serde to
  1.0.219 did not help. CI now fails on any `f32.`/`f64.` instruction (`wasm-opt --print`), and
  Doctor has rule `FLOAT_OPS`.
- **Debug info.** Rust 1.78 ships std for wasm32 with debug info, so a release contract was about
  1.6 MB, over the 800 KB upload limit, even with `debug = false`. `strip = true` in the release
  profile and `wasm-opt --strip-debug` bring it to about 220 KB.
- **Fee floor.** Every Cosmos transaction must pay at least 10,000 umec, whatever its gas:
  `fee must greater than or equal 10000umec: got 7644umec: insufficient fee` (code 13). CosmJS's
  `"auto"` fee (gas x 1.4 x 0.02umec) falls under it for small transactions. `shipyard deploy`
  now pays `max(gas x 1.4 x 0.02, 10000)` umec.
- **Contracts read only SCT deposits.** `FixedDepositForSctPrompt` answers only for deposits made
  with `MsgDoFixedDepositForSctPrompt`; an ordinary deposit gives `staking, code: 1115` ("fixed
  deposit not found"). That message needs an ME ID (`ErrDidNotExists`), at least 0.01 MEC and a term
  the region's `fixed_deposit_cfg` has active (testnet: region `me_earth`, term 1). No such deposit
  existed on testnet on Dec 8. Doctor has rule `BOND_NOT_SCT`.
- **EVM transactions on the explorer.** The explorer cannot open a 0x hash. Each EVM transaction is
  carried by a Cosmos transaction, found with `GET /cosmos/tx/v1beta1/txs?events=ethereum_tx.ethereumTxHash='0x...'`.
  The SDK's `RestClient.cosmosHashForEvmTx` does this, and the CLI links that hash.
- **Costs.** The EVM gas price on testnet was 7 wei: deploying MeIdRegistry (1.65M gas) cost about
  0.00000001 MEC. A 241 KB wasm upload cost 202,216 umec (0.002 MEC).

## 8. ME IDs on testnet (Dec 9, 2026)

- `/metaearth/did/did_infos?pagination.limit=1000` returned 318 ME IDs, all `DID_STATUS_ACTIVE`:
  204 at level two, 114 at level one. With no inactive ME ID on testnet, `MeIdError::Inactive` is
  covered by unit tests only.
- 12 ME IDs have a `sub_account`. Through me-id-example, `require_me_id_via_main` passes for ME ID
  `1788228745701` (main `me1q6r98...x5p`, sub-account `me1ya7x...yrc`) and refuses another ME ID's
  sub-account with `NotSubAccount` (RUST-04). The sub-account itself has no ME ID record of its own,
  which confirms section 2. Output in `evidence/testnet-deploys.md`.

## 9. A real testnet ME ID end to end (Dec 11, 2026)

- **ME Pass shows mainnet.** A wallet with the ME ID badge in ME Pass had its ME ID and balance on
  mainnet only (testnet: no ME ID, 0 MEC). Testnet ME IDs come from the "Testnet ME ID" tab of
  https://www.mec.me/en-US/faucet (email code), which gave a fresh address a level-1 ME ID at once.
- **ME Pass keys are eth_secp256k1.** ME Pass labels its addresses "Keccak-256": the me1 address is
  the last 20 bytes of keccak256 of the public key, the same bytes as the 0x address. Cosmos
  transactions from such a key need `/ethermint.crypto.v1.ethsecp256k1.PubKey` and a signature over
  keccak256 of the sign doc; CosmJS's default secp256k1 signer gives a different address.
- **SCT deposits work.** `MsgDoFixedDepositForSctPrompt { account, principal, term }` with 0.01 MEC,
  term 1 from a level-1 ME ID went through (deposit 23, region `me_earth`, rate 0.3, unlocks after one
  day). The contract-allowed `FixedDepositForSctPrompt` query then returns it, and `require_bond`
  passes, refuses a larger minimum, a later lock date and another owner (RUST-05).
- Output: `evidence/testnet-run-dec11.md`.
