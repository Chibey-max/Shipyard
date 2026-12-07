# me-savings-circle (TPL-04)

A rotating savings circle for verified people on ME Hub, built on `shipyard-me-id`.

- `Join { deposit_id }`: needs an ACTIVE ME ID at `min_level`, one seat per ME ID, and a fixed
  deposit you own of at least `bond_min` umec that stays locked for `max_members` rounds.
- The circle starts when it is full. Each round every member sends `Contribute {}` with exactly
  `contribution` umec; when all have paid, the pot goes to that round's member (join order).
- `CloseRound {}` (anyone, after the round deadline): members who did not pay are marked as
  defaulted and drop out. If the round's recipient defaulted, the money paid that round is refunded.
- `Leave {}` before the circle starts. Queries: `Config {}`, `Circle {}`, `Member { address }`.

**Finding your deposit ID.** ME lets contracts read one fixed deposit by owner and ID
(`/metaearth.wstaking.Query/FixedDepositForSctPrompt`), not list them. Look yours up first:

```bash
curl https://beta-hub-1317.explorer-testnet.me/metaearth/wstaking/fixed_deposit_by_acct/<me1...>/NOT_EXPIRED
```

**Limit.** A contract cannot seize a fixed deposit, so the bond proves commitment; it is not
collateral. The bond is re-checked on every contribution.

```bash
cargo test -p me-savings-circle
```
