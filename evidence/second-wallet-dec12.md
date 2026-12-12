# Second-wallet run, Dec 12 2026 (ME testnet)

One person, one ME ID, two wallets. ME lets an ME ID link one sub-account, so the same
person can hold a second address. Shipyard's contracts give that person one seat, not two.
This run proves it on ME testnet with real transactions.

Run with `node scripts/second-wallet.mjs all` (steps can run one at a time). The full record is
[`second-wallet-run.json`](second-wallet-run.json). Every result below is also a claim in
[`claims.json`](claims.json) (group "Second wallet"), so `npx @shipyard-me/cli verify` re-checks it.

## The wallets

A throwaway testnet wallet, made for this run. Both addresses come from the same private key,
which ME requires for a sub-account.

| Role | Address | Key |
|---|---|---|
| Main, holds ME ID `2612129581092` (active, level 2) | `me15p7qemeuk7gn0ul62xqaqjzarpzzsd77w8efrq` | Cosmos secp256k1, `m/44'/118'/0'/0/0` |
| Sub-account | `me1lvhhra885pvu4llkts0eukfkmz8mqj7ezh9nsk` = `0xFB2f71F4E7A059caFfF65C1F9e5936d88FB04bd9` | ethsecp256k1, same private key |

## 1. Link the sub-account

The main wallet sends `MsgCreateSubAccount` (x/kyc). Its ME ID now names the sub-account.

- Tx `D2FE053C76F29E5B50F420164C28ED2D0C40467DB9C5BC77937A04200131528C`, block 5810971, success
- ME ID after: `"sub_account": "me1lvhhra885pvu4llkts0eukfkmz8mqj7ezh9nsk"`
- The Rust kit agrees: `require_me_id_via_main { main, sender: sub-account, min_level: two }` returns ok

## 2. CosmWasm membership: one seat per ME ID

Contract `me13c0qymncwge9y7d6jz8eyp5fj9cxm83yezycavf5k4g5t2pywwksmy3p9n` (TPL-01, `me-gated-membership`).

| Step | Tx | Result |
|---|---|---|
| Main wallet sends `join {}` | `E61B8715F002B5582B95A0F1AFC9079AF6FF45C04C9FDA5D28CC7A8F769E927F` | success, block 5810979, seat for ME ID `2612129581092` |
| Sub-account sends `join_as_sub_account { main }` | `8DE10B81725E8C41AB1DDB886F35224CB8F0A12C8FF75D58F9BF18A4F6E06894` | refused on chain, code 5, block 5810981 |

The refusal, from the chain:

```
failed to execute message; message index: 0: this ME ID already holds a seat
(held by me15p7qemeuk7gn0ul62xqaqjzarpzzsd77w8efrq): execute wasm contract failed
```

The sub-account signed this Cosmos transaction with its ethsecp256k1 key (keccak256 over the
SignDoc), which ME accepts. The contract read the link, found the ME ID, and found the seat taken.

## 3. Solidity poll: the sub-account votes once

Poll `0xc128B226B6e872c49019C954513449F703171D4c` (TPL-02), registry `0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F`.

| Step | Tx | Result |
|---|---|---|
| `shipyard attest 0xFB2f... --main me15p7... --relay` | `0x28d8119bf57083d22dfb7c12c20324393a131a98654212ea3488d846c9cb1b33` | 3 of 3 attesters signed, relayed, block 5810991; registry level 2 |
| Sub-account calls `vote(1)` | `0xe6cb48d32071e1eef98681f762a8d3ac2f1850ae1564bfe72189b26d915e6d96` | success, block 5810993; results now `[1, 1, 0]` |
| Sub-account calls `vote(2)` again | (dry run) | reverts `AlreadyVoted(0xFB2f71F4E7A059caFfF65C1F9e5936d88FB04bd9)`, `0xd449d674` |

On ME only the sub-account can send EVM transactions: the main wallet's Cosmos key has no
EVM address that it can sign for. So in the poll, the person's only EVM wallet is the
sub-account, and it gets one vote. The poll also claims one seat per ME ID hash
(`SeatTaken`), which covers any other wallet that ever holds a proof for the same ME ID.

## 4. A wallet that is not linked is refused

A fresh wallet (`0x3a8Fb5F5A73E1Da527678DaB879d560553b9BAB9`) signs a real ownership proof
and claims the main wallet's ME ID. All three attesters refuse it:

```
0 of 3 signers agreed, need 2: NOT_LINKED the wallet is not the main address or its sub-account
```

So the only way to a second vote would be a second ME ID, which means a second verified person.

## Check it yourself

```bash
npx @shipyard-me/cli verify           # 59 claims live, including the 11 above
npx @shipyard-me/cli verify --offline # against the saved snapshot
```

The registry proof for the sub-account lasts 30 days (until Jan 11 2027). After that,
`sw-sub-verified` fails until the proof is renewed; the transactions stay on chain.
