# ME testnet deploys (Dec 8, 2026)

Deployed with `shipyard deploy` from throwaway testnet keys. Deployers:
EVM `0x43e5c98b19C9f0A5dFcAF45154282103C2eaF0a3`, CosmWasm `me13uvj3u48lsxmp9g6kf5a4y4c046w9zwp8xtxav`.

## Contracts

| Contract | Requirement | Address | Deploy transaction |
| --- | --- | --- | --- |
| MeIdRegistry (2 of 3) | SOL-06 | [`0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F`](https://www.explorer-testnet.me/en-US/accountDetails/me1ww36frz0ntjeaqg9m5rt77rvesdpk930tm0gvk) | EVM `0x58722905d03be125c7ef17daf735661927a6b3cd65f254677ff9d45db4dbac28`, [Cosmos E1F171F4...](https://www.explorer-testnet.me/en-US/transactions/E1F171F4FB25300B0D3B21F9A6F5538F125768A1ADBAC5BC6C9FDF04D728A94E?netType=hub) |
| OneHumanOneVotePoll | TPL-02 | [`0xc128B226B6e872c49019C954513449F703171D4c`](https://www.explorer-testnet.me/en-US/accountDetails/me1cy5tyf4kum3vjyqe9g2y2dzflupnz82vs5ax2c) | EVM `0x43087e5de73cb9c685f483cc7de6a20cbcc9206208ff31f047d48b5ec393c630`, [Cosmos FCBDB7EC...](https://www.explorer-testnet.me/en-US/transactions/FCBDB7EC455123D5B411C7C24DC0988E39F4482AA2FE8B00F61529C20B603396?netType=hub) |
| MeIdMembership (Dec 9) | TPL-01 | [`0xD0607842676e753c7458f7141aaf16B0F95f119B`](https://www.explorer-testnet.me/en-US/accountDetails/me16ps8ssn8de6ncazc7u2p4tckkru47yvm0se3k6) | EVM `0xdc6f56682205852ca16187b9a6ea6e7d2cd964c6fa95be0c7369cc28ab95366c`, [Cosmos E7A5899E...](https://www.explorer-testnet.me/en-US/transactions/E7A5899EC3DA769F442AB6B36FF7D359C8670CB3AE774D8FBFA5697C6777CCB5?netType=hub) |
| me-id-example (code 83) | RUST-02, RUST-08 | [`me1hf9sthktjpdd84fruely0pdqlv8gcxhpx2rm5rhmt42gt64v8g7swxgrg5`](https://www.explorer-testnet.me/en-US/accountDetails/me1hf9sthktjpdd84fruely0pdqlv8gcxhpx2rm5rhmt42gt64v8g7swxgrg5) | [AABA35F4...](https://www.explorer-testnet.me/en-US/transactions/AABA35F48ED67E5E803A17A0BF18538BBC15C89729A6D03F20C0A5C9A0A1F406?netType=hub) |
| me-gated-membership (code 84) | TPL-01 | [`me13c0qymncwge9y7d6jz8eyp5fj9cxm83yezycavf5k4g5t2pywwksmy3p9n`](https://www.explorer-testnet.me/en-US/accountDetails/me13c0qymncwge9y7d6jz8eyp5fj9cxm83yezycavf5k4g5t2pywwksmy3p9n) | [319C73AD...](https://www.explorer-testnet.me/en-US/transactions/319C73AD29F666F49B961FAAE15D6704A034D5D8BDADA82FA08278959209F713?netType=hub) |
| me-escrow (code 85) | TPL-03 | [`me19lnz6jqczuwcersayv0mplgk47qzfaql0832d4la2hny4l4su9tsu46pt3`](https://www.explorer-testnet.me/en-US/accountDetails/me19lnz6jqczuwcersayv0mplgk47qzfaql0832d4la2hny4l4su9tsu46pt3) | [B35004D8...](https://www.explorer-testnet.me/en-US/transactions/B35004D8ED8838E6A11A3FC333F75BCA014FD790F104A1A26E4A6C43058F3C4E?netType=hub) |
| me-savings-circle (code 86) | TPL-04 | [`me1sl04jnufm7c8gzk7u3asdh2m9xphrk5y7h9kazdklz6u3lf3twlsj2puaa`](https://www.explorer-testnet.me/en-US/accountDetails/me1sl04jnufm7c8gzk7u3asdh2m9xphrk5y7h9kazdklz6u3lf3twlsj2puaa) | [D2BAA25A...](https://www.explorer-testnet.me/en-US/transactions/D2BAA25A3DC356C2C301CFF60EAC7FA158448F93E38CD368187E319564BCD3FC?netType=hub) |

Registry attesters (threshold 2): `0xE55555AFec56305C46A8E8c0751b4B77697752b5`,
`0x0c2d9F539800cFe39441A151939f972c3d41B21F`, `0x32858135366Ae485Fc97E4251A937b2ce787a7e1`.
Poll: "Which Shipyard tool should we polish next?" (Doctor, MCP server, Templates), level 1, open 30 days.
Savings circle: level 1, 0.01 MEC a round, 3 members, 1 hour rounds, bond of at least 0.01 MEC.

## Registry and poll, read back

```
$ cast call 0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F 'threshold()(uint256)'
2
$ cast call 0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F 'isAttester(address)(bool)' 0xE55555AFec56305C46A8E8c0751b4B77697752b5
true
$ cast call 0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F 'isAttester(address)(bool)' 0x0c2d9F539800cFe39441A151939f972c3d41B21F
true
$ cast call 0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F 'isAttester(address)(bool)' 0x32858135366Ae485Fc97E4251A937b2ce787a7e1
true
$ cast call 0xc128B226B6e872c49019C954513449F703171D4c 'options()(string[])'
["Doctor", "MCP server", "Templates"]
$ cast call 0xc128B226B6e872c49019C954513449F703171D4c 'isOpen()(bool)'
true
$ cast call 0xc128B226B6e872c49019C954513449F703171D4c 'vote(uint256)' 0 --from 0x43e5...f0a3   # a wallet the registry has not verified
Error: server returned an error response: error code 3: execution reverted, data: "0x1415d0a100000000000000000000000043e5c98b19c9f0a5dfcaf45154282103c2eaf0a300000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001"
# 0x1415d0a1 = NotVerified(address account, uint8 have, uint8 need): have 0, need 1
```

## MeIdMembership, read back (Dec 9)

Minimum level 1, on the registry above.

```
$ cast call 0xD0607842676e753c7458f7141aaf16B0F95f119B 'meIdRegistry()(address)'
0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F
$ cast call 0xD0607842676e753c7458f7141aaf16B0F95f119B 'minLevel()(uint8)'
1
$ cast call 0xD0607842676e753c7458f7141aaf16B0F95f119B 'memberCount()(uint256)'
0
$ cast call 0xD0607842676e753c7458f7141aaf16B0F95f119B 'join()' --from 0x43e5...f0a3   # a wallet the registry has not verified
Error: server returned an error response: error code 3: execution reverted, data: "0x1415d0a100000000000000000000000043e5c98b19c9f0a5dfcaf45154282103c2eaf0a300000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001"
# 0x1415d0a1 = NotVerified(address account, uint8 have, uint8 need): have 0, need 1
```

## ME ID Kit for Rust on testnet, through me-id-example (RUST-02, RUST-03, RUST-05, RUST-06)

Read-only smart queries against real testnet accounts. `me1q30g...hzl` holds ME ID 0000000000001
(level 2, active); the deployer `me13uvj...xtxav` has none.

```
$ query {"me_id":{"address":"me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl"}}
{"data":{"did":"0000000000001","address":"me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl","status":"active","kyc_level":"two","sub_account":""}}

$ query {"me_id":{"address":"me13uvj3u48lsxmp9g6kf5a4y4c046w9zwp8xtxav"}}
{"data":{"did":"","address":"me13uvj3u48lsxmp9g6kf5a4y4c046w9zwp8xtxav","status":"inactive","kyc_level":"none","sub_account":""}}

$ query {"require_me_id":{"address":"me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl","min_level":"one"}}
{"data":{"ok":true,"reason":""}}

$ query {"require_me_id":{"address":"me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl","min_level":"three"}}
{"data":{"ok":false,"reason":"ME ID level too low: has Two, needs Three"}}

$ query {"require_me_id":{"address":"me13uvj3u48lsxmp9g6kf5a4y4c046w9zwp8xtxav","min_level":"one"}}
{"data":{"ok":false,"reason":"me13uvj3u48lsxmp9g6kf5a4y4c046w9zwp8xtxav has no ME ID"}}

$ query {"region":{"region_id":"chn"}}
{"data":{"region_id":"chn","name":"CHN","creator":"me1eff5px4606z48lwehyvapane9tc9lekn9c4d5t","operator_address":"mevaloper1nphkqay2jhk6q88k7q4u57ex35298dkpeu5xsg","nft_class_id":"CHN-NFT-CLASS-ID","region_treasure_addr":"me1j8xqe7uqnu4250tzur2628aql2mqfdx042sy4p","deposit_interest_addr":"me1xxcjqyeynpd5u7s3aryms50naswm8wl9nu387s"}}

$ query {"fixed_deposit":{"address":"me1wdywsn9emstjgz4tqe2vnmea82mjtalsxx42ns","id":2}}
{"code":2,"message":"codespace wasm code 9: query wasm contract failed: Generic error: fixed deposit query failed: codespace: staking, code: 1115","details":[]}

```

The last query is expected to fail: deposit 2 is an ordinary fixed deposit, and contracts can only
read deposits made with `MsgDoFixedDepositForSctPrompt` (docs/findings.md, section 7). None existed
on testnet on Dec 8.

## Sub-accounts (RUST-04), Dec 9

ME ID `1788228745701` on `me1q6r98...x5p` links sub-account `me1ya7x...yrc`. 12 of the 318 ME IDs
on testnet have a sub-account; all 318 are active, so the "inactive" case is covered by unit tests only.

```
$ query {"me_id":{"address":"me1q6r9892hl6dn88zhed8rt5d2rrysa84fltnx5p"}}
{"data":{"did":"1788228745701","address":"me1q6r9892hl6dn88zhed8rt5d2rrysa84fltnx5p","status":"active","kyc_level":"two","sub_account":"me1ya7xmdc765w9nwaqw3fvmr2tn73xh2d5f3vyrc"}}

$ query {"require_me_id_via_main":{"main":"me1q6r9892hl6dn88zhed8rt5d2rrysa84fltnx5p","sender":"me1ya7xmdc765w9nwaqw3fvmr2tn73xh2d5f3vyrc","min_level":"two"}}
{"data":{"ok":true,"reason":""}}

$ query {"require_me_id_via_main":{"main":"me1q6r9892hl6dn88zhed8rt5d2rrysa84fltnx5p","sender":"me1lfr0r096aj9fgf3k2sapawn0chpnw7gxdw0vcn","min_level":"two"}}
{"data":{"ok":false,"reason":"me1lfr0r096aj9fgf3k2sapawn0chpnw7gxdw0vcn is not the sub-account linked to the ME ID of me1q6r9892hl6dn88zhed8rt5d2rrysa84fltnx5p"}}

$ query {"require_me_id_via_main":{"main":"me1q6r9892hl6dn88zhed8rt5d2rrysa84fltnx5p","sender":"me1ya7xmdc765w9nwaqw3fvmr2tn73xh2d5f3vyrc","min_level":"three"}}
{"data":{"ok":false,"reason":"ME ID level too low: has Two, needs Three"}}

$ query {"me_id":{"address":"me1ya7xmdc765w9nwaqw3fvmr2tn73xh2d5f3vyrc"}}
{"data":{"did":"","address":"me1ya7xmdc765w9nwaqw3fvmr2tn73xh2d5f3vyrc","status":"inactive","kyc_level":"none","sub_account":""}}
```

## Contracts refuse a wallet without an ME ID

Execute simulated from the deployer (no ME ID). Nothing was broadcast.

```
$ execute {"join":{}} on me-gated-membership
Query failed with (6): rpc error: code = Unknown desc = failed to execute message; message index: 0: me13uvj3u48lsxmp9g6kf5a4y4c046w9zwp8xtxav has no ME ID: execute wasm contract failed [CosmWasm/wasmd@v0.43.0/x/wasm/keeper/keeper.go:395] With gas wanted: '18446744073709551615' and gas used: '230299' : unknown request
$ execute {"verify":{}} on me-id-example
Query failed with (6): rpc error: code = Unknown desc = failed to execute message; message index: 0: me13uvj3u48lsxmp9g6kf5a4y4c046w9zwp8xtxav has no ME ID: execute wasm contract failed [CosmWasm/wasmd@v0.43.0/x/wasm/keeper/keeper.go:395] With gas wanted: '18446744073709551615' and gas used: '230393' : unknown request
```

## What went wrong first, and the fixes

- First upload refused: `Float operator detected: F64Load ... The use of floats is not supported`
  (simulation only, nothing spent). Fixed in `shipyard-me-id`'s decoder.
- First instantiate refused: `fee must greater than or equal 10000umec: got 7644umec: insufficient fee`.
  Fixed with a fee floor in `shipyard deploy`. Code 82 was uploaded before this fix and never instantiated.
- `fetch failed` on the first connect after a long build, several times. `shipyard deploy` now retries the connect.
