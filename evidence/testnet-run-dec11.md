# ME testnet run with a real ME ID (Dec 11, 2026)

Tester wallet `me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw` (`0xA303cDd810eCeFc14Fc6Fd8830d22A106b20Fa84`):
a throwaway eth_secp256k1 key, given testnet ME ID `2612117413907` (level 1) through the
"Testnet ME ID" tab of https://www.mec.me/en-US/faucet. Funded with 0.3 testnet MEC from the deployer (EVM tx `0x45a83c152183e71c335f4ac6a94815eb3fad6c136ee8bf445f7ff786435d8087`)
([account](https://www.explorer-testnet.me/en-US/accountDetails/me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw)). Signers ran locally on ports 8787 to 8789.

## 1. Proof with one signer down (ATT-01, ATT-03, CLI-05)

Signer s3 was not running. `shipyard attest` collected s1 and s2, and the relayer submitted to MeIdRegistry.

```
$ shipyard attest 0xA303cDd810eCeFc14Fc6Fd8830d22A106b20Fa84 --min-level 1 --relay
Proof signed by 2 of 3 signers
Subject   0xA303cDd810eCeFc14Fc6Fd8830d22A106b20Fa84
Level     1
Expires   2027-01-10T07:14:49.000Z
Nonce     0xe9d67caf1acab2284f31eb6650e9462eecfed3ee99c20f27fa45cc79e777891a
Signer down or refused: http://localhost:8789 (UNREACHABLE)
Submitted to MeIdRegistry: 0x2f66fececa230fd558002be61d736f82cf8cb9f0ad54820989e6ba4fc860fbdd
Explorer  https://www.explorer-testnet.me/en-US/transactions/00837F2F12327A9A6420235D326B755134A8920EB4A3814C3500EAB3EAD2F493?netType=hub
```

A second wallet cannot borrow this ME ID: the signers refuse a subject that is not the ME ID's main
address or its linked sub-account.

```
$ shipyard attest 0xA303...Fa84 --subject 0xf540e12aC273d5F2365C9FEA2FF56E2444B7bBf0 --min-level 1
Error: 0 of 2 signers agreed, need 2: NOT_LINKED the subject is not the main address or its sub-account
  Stuck? shipyard doctor "0 of 2 signers agreed, need 2: NOT_LINKED the subject is not the main address or its sub-account"
```

## 2. Registry, poll and Solidity membership (SOL-02, SOL-04, TPL-02, TPL-01)

```
$ cast call 0x73A3...161F 'isVerified(address,uint8)(bool)' 0xA303cDd810eCeFc14Fc6Fd8830d22A106b20Fa84 1
true
$ cast call 0x73A3...161F 'levelOf(address)(uint8)' 0xA303cDd810eCeFc14Fc6Fd8830d22A106b20Fa84
1
$ cast send 0xc128...4c 'vote(uint256)' 0   # from the verified wallet
status 1 tx 0x6a9e8b450ddc4b11ec6564c37827dbf5dbf419469249545f576f99a2408f6f49
$ cast call 0xc128...4c 'results()(uint256[])'
[1, 0, 0]
$ cast call 0xc128...4c 'vote(uint256)' 1 --from 0xA303cDd810eCeFc14Fc6Fd8830d22A106b20Fa84   # the same wallet again
Error: server returned an error response: error code 3: execution reverted, data: "0xd449d674000000000000000000000000a303cdd810ecefc14fc6fd8830d22a106b20fa84"
$ cast send 0xD060...119B 'join()'
status 1 tx 0x2360a6ef8903d1cf8b4fc5e04621ac631fba4c2e00d7d69664ad7193f4821281
$ cast call 0xD060...119B 'memberCount()(uint256)'
1
$ cast call 0xD060...119B 'isActiveMember(address)(bool)' 0xA303cDd810eCeFc14Fc6Fd8830d22A106b20Fa84
true
$ cast call 0xD060...119B 'join()' --from 0xf540e12aC273d5F2365C9FEA2FF56E2444B7bBf0   # a wallet with no proof
Error: server returned an error response: error code 3: execution reverted, data: "0x1415d0a1000000000000000000000000f540e12ac273d5f2365c9fea2ff56e2444b7bbf000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001"
# 0xd449d674 = AlreadyVoted(address)
# 0x1415d0a1 = NotVerified(address account, uint8 have, uint8 need): have 0, need 1
```

## 3. SCT fixed deposit read by the Rust kit (RUST-05)

`MsgDoFixedDepositForSctPrompt` from the tester wallet: 1,000,000 umec (0.01 MEC), term 1, region
`me_earth`. Signed with the wallet's eth_secp256k1 key (`/ethermint.crypto.v1.ethsecp256k1.PubKey`,
signature over keccak256 of the sign doc), fee 10,000 umec.

```
account me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw (number 3358, sequence 2)
simulate ok: gas used 267077, will pay 10000 umec for 373908 gas
{
 "txhash": "95CFE735A19D38D020680BB9EEC7313FC95E2478CD60945EDACFDE91A8FDABA4",
 "code": 0,
 "raw_log": "[]",
 "codespace": ""
}
# block 5786850: events fixed_deposit (id 23, regionId me_earth, rate 0.3) and fixed_deposit_for_sct_prompt (id 23)

$ query {"me_id":{"address":"me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw"}}
{"data":{"did":"2612117413907","address":"me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw","status":"active","kyc_level":"one","sub_account":""}}

$ query {"fixed_deposit":{"address":"me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw","id":23}}
{"data":{"id":23,"account":"me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw","principal":{"denom":"umec","amount":"1000000"},"interest":{"denom":"umec","amount":"821"},"start_time":"1796973513782932177","end_time":"1797059913782932177","term":1,"rate":"0.300000000000000000"}}

$ query {"require_bond":{"address":"me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw","id":23,"min_umec":"1000000","until":"1765400000000000000"}}
{"data":{"ok":true,"reason":""}}

$ query {"require_bond":{"address":"me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw","id":23,"min_umec":"5000000","until":"1765400000000000000"}}
{"data":{"ok":false,"reason":"bond too small: 1000000 umec, needs 5000000 umec"}}

$ query {"require_bond":{"address":"me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw","id":23,"min_umec":"1000000","until":"1893456000000000000"}}
{"data":{"ok":false,"reason":"bond unlocks at 1797059913.782932177, needs to stay locked until 1893456000.000000000"}}

$ query {"require_bond":{"address":"me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl","id":23,"min_umec":"1000000","until":"1765400000000000000"}}
{"data":{"ok":false,"reason":"fixed deposit 23 belongs to me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw, not me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl"}}

```

## 4. CosmWasm templates with a real ME ID (TPL-01, TPL-03, TPL-04, RUST-08)

```
$ execute {"join":{"deposit_id":23}} on me-savings-circle
 "txhash": "BA6E5FBAA8C4994EF3BC56C2FD1543337714369265C11FFED3FAAFF6357A2812",
 "code": 0,
 "raw_log": "[]",
$ execute {"join":{}} on me-gated-membership
 "txhash": "D10E93A3CDE0FF215D654EA69498C5D410EAF4CAEE2607D5D2C51377B4E5B4A1",
 "code": 0,
 "raw_log": "[]",
$ execute {"verify":{}} on me-id-example
 "txhash": "20E1BA26052AD43077A76A22504D74442F5788A1FB24B2121BE81E22BDBB3491",
 "code": 0,
 "raw_log": "[]",

$ query {"member":{"address":"me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw"}} on me-savings-circle
{"data":{"member":{"address":"me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw","did":"2612117413907","deposit_id":23,"defaulted":false,"received":"0"},"paid_this_round":false}}

$ query {"circle":{}} on me-savings-circle
{"data":{"status":"filling","round":0,"recipient":null,"round_deadline":null,"collected":"0","members":[{"address":"me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw","did":"2612117413907","deposit_id":23,"defaulted":false,"received":"0"}]}}

$ query {"member":{"address":"me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw"}} on me-gated-membership
{"data":{"member":{"address":"me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw","did":"2612117413907","level":"one","joined_at":1796973617}}}

$ query {"config":{}} on me-id-example
{"data":{"min_level":"one","verified_count":1}}

$ simulate create on me-escrow with a seller that has no ME ID (me13uvj...xtxav)
simulate failed: failed to execute message; message index: 0: me13uvj3u48lsxmp9g6kf5a4y4c046w9zwp8xtxav has no ME ID: execute wasm contract failed [CosmWasm/wasmd@v0.43.0/x/wasm/keeper/keeper.go:395] With gas wanted: '18446744073709551615' and gas used: '285724' 
$ execute create on me-escrow, seller me1q30g...hzl (active ME ID), 0.001 MEC, deadline in 2 minutes
 "txhash": "F3B25073D460DE4C72D711E94AA1815E25B8D0C5A1483CB5AE8F553908A9A24D",
 "code": 0,

$ execute {"refund":{"id":0}} on me-escrow (buyer, after the deadline)
 "txhash": "9C56C70BEBE72310CA03964FBF81487F927476F929382E2DE9034705F07E7498",
 "code": 0,
$ query {"escrow":{"id":0}}
{"data":{"escrow":{"id":0,"buyer":"me15vpumkqsanhuzn7xlkyrp532zp4jp75yjxcjyw","seller":"me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl","amount":"100000","description":"shipyard test deal","deadline":"1796973797000000000","created_at":"1796973681103910507","status":"refunded"}}}
```

The escrow was opened with a 2 minute deadline and refunded to the buyer after it, so no MEC left the
tester wallet beyond fees.

## Not covered

- Same-ME-ID second wallet in the poll (TPL-02 done-when): the registry only vouches for an ME ID's
  main address or its linked sub-account, and linking a sub-account is done in ME Pass. Covered by
  Foundry tests (`test_secondWalletOfSamePersonIsBlocked`) until a linked sub-account exists.
- MetaMask, Keplr and ME Pass in a browser (ATT-02): needs the website's Verify page.

## 5. Hosted signers (ATT-03, ATT-05)

Signer s1 on Render (`https://shipyard-attester-render.onrender.com`, also the relayer) and s2 on
Cloudflare Workers (`https://shipyard-attester.shipyard-me-attester.workers.dev`). Both report
`"hub":"ok"` on `/health?deep=1`. The first Workers deploy failed to read ME Hub ("Illegal invocation",
then HTTP 403): the hub client now calls `fetch` unbound and sends a User-Agent.

```
$ SHIPYARD_SIGNERS=<render>,<cloudflare> SHIPYARD_RELAYER=<render> shipyard attest 0xA303...Fa84 --min-level 1 --relay
Proof signed by 2 of 2 signers
Subject   0xA303cDd810eCeFc14Fc6Fd8830d22A106b20Fa84
Level     1
Expires   2027-01-10T07:58:20.000Z
Nonce     0x886694cc8f452b861fc2c1fd2f6d12a4795daaa7feef2a2232bec042ff9877b6
Submitted to MeIdRegistry: 0xaf23715d96dee7b50def6f8ddbd48a3e0b72c272b19f94ea49d2881587f47da8
Explorer  https://www.explorer-testnet.me/en-US/transactions/4D1923A584A96DFF9CFEE6FB8922CB46A84FD70721AED9066FC6D72729EB170C?netType=hub
```

## 5b. All three signers hosted (ATT-03)

Signer s3 on Vercel (`https://shipyard-attester.vercel.app`). Three hosts, three keys, each reading
ME Hub on its own (`"hub":"ok"`).

```
$ SHIPYARD_SIGNERS=<render>,<cloudflare>,<vercel> SHIPYARD_RELAYER=<render> shipyard attest 0xA303...Fa84 --min-level 1 --relay
Proof signed by 3 of 3 signers
Subject   0xA303cDd810eCeFc14Fc6Fd8830d22A106b20Fa84
Level     1
Expires   2027-01-10T08:25:06.000Z
Nonce     0x07451da189a8dcd0770bc8d9fd8d678b52cec1a2322abfae66beb7be32e6d78a
Submitted to MeIdRegistry: 0xb4c96838e15a984348f0a32c36e53d2a699aad00ef420ce94e9973ffaee33569
Explorer  https://www.explorer-testnet.me/en-US/transactions/4B6EB653CAC07B1BF6802723AB021375A3FE2D003801C96D04754C7C8A3499FD?netType=hub

$ SHIPYARD_SIGNERS=<cloudflare>,<vercel> shipyard attest 0xA303...Fa84 --min-level 1   # Render left out
Proof signed by 2 of 2 signers
Subject   0xA303cDd810eCeFc14Fc6Fd8830d22A106b20Fa84
Level     1
```

## 6. Published

- `shipyard-me-id` 0.1.0 on crates.io (RUST-08), Dec 11.
- `@shipyard-me/doctor` 0.1.0 and `shipyard-mcp` 0.1.0 on npm, Dec 11.
- `@shipyard-me/sdk`, `@shipyard-me/cli`, `@shipyard-me/contracts` (SOL-07) and `create-me-dapp` 0.1.0 on npm, Dec 11.
- `@shipyard-me/sdk`, `@shipyard-me/doctor`, `@shipyard-me/cli` and `shipyard-mcp` 0.1.1 on npm, Dec 11:
  explorer links under `en-US` after the explorer dropped `en_US`. Checked from a clean folder:
  `npx -y shipyard-mcp@0.1.1` reports 0.1.1 with 12 tools, and `get_tx` links the working route.
