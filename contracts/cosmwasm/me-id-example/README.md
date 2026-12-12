# me-id-example

The example contract for [`shipyard-me-id`](../me-id) (RUST-08). Every kit call is a read-only
query, so you can try the kit on ME testnet with no transaction fees, and `Verify` shows the usual
pattern: check the sender's ME ID, then act.

| Message | Kit call |
| --- | --- |
| `{"me_id":{"address":"me1..."}}` | `me_id`: the record; no ME ID has an empty `did` |
| `{"require_me_id":{"address":"me1...","min_level":"one"}}` | `require_me_id`: `{ ok, reason }` |
| `{"require_me_id_via_main":{"main":"me1...","sender":"me1...","min_level":"one"}}` | `require_me_id_via_main` |
| `{"fixed_deposit":{"address":"me1...","id":2}}` | `fixed_deposit` |
| `{"require_bond":{"address":"me1...","id":2,"min_umec":"100000000","until":"1790000000000000000"}}` | `require_bond` |
| `{"region":{"region_id":"chn"}}` | `region` |
| execute `{"verify":{}}` | `require_me_id` on the sender, then counts them |

A failed check comes back as `{ "ok": false, "reason": "me1... has no ME ID" }`. A chain error is
a query error, so it can never be mistaken for a failed or passed check.

```bash
shipyard compile
SHIPYARD_MNEMONIC="..." shipyard deploy --contract me_id_example --args '{"min_level":"one"}'
```
