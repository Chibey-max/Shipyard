# me-escrow (TPL-03)

Escrow between two verified people on ME Hub, built on `shipyard-me-id`.

- `Create { seller, description, deadline }` with MEC attached: the sender is the buyer. Buyer and
  seller must both hold an ACTIVE ME ID at `min_level`.
- `Release { id }`: the buyer pays the seller. The seller's ME ID is checked again at this moment.
- `Refund { id }`: the seller at any time, or the buyer once `deadline` has passed.
- Queries: `Config {}`, `Escrow { id }`, `Escrows { party, start_after, limit }`.

```bash
cargo test -p me-escrow
cargo wasm && wasm-opt -Oz --signext-lowering target/wasm32-unknown-unknown/release/me_escrow.wasm -o me_escrow.wasm
```

Amounts are in umec: 1 MEC = 100,000,000 umec.
