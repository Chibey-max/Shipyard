# shipyard-me-id

ME ID for CosmWasm contracts on ME Network, in one call.

```rust
use shipyard_me_id::{require_me_id, KycLevel};

pub fn join(deps: DepsMut, info: MessageInfo) -> Result<Response, ContractError> {
    require_me_id(&deps.querier, info.sender.as_str(), KycLevel::One)?;
    // only verified people reach this line
    Ok(Response::new().add_attribute("action", "join"))
}
```

| Function | What it does |
| --- | --- |
| `me_id(q, addr)` | Reads an ME ID. No ME ID returns level `None`; any other failure is an error. |
| `require_me_id(q, addr, min_level)` | Fails unless the ME ID is active and at or above `min_level`. Typed errors: `NotFound`, `Inactive`, `LevelTooLow`. |
| `require_me_id_via_main(q, api, main, sender, min_level)` | For sub-accounts: checks `main`'s ME ID and that its linked sub-account is `sender`. |
| `fixed_deposit(q, addr, id)` | Reads one fixed deposit (MEC locked in ME staking). |
| `require_bond(q, addr, id, min_umec, until)` | Fails unless the deposit belongs to `addr`, holds enough umec, and stays locked until `until`. Only deposits made with `MsgDoFixedDepositForSctPrompt` can be read by contracts. |
| `region(q, region_id)` | Reads a region (country zone). |

Rules the crate enforces:

- Only an **active** ME ID counts as verified.
- "No ME ID" (`codespace: did, code: 111`) is level `None`. Every other chain error is returned as an error.
- Reads proto-JSON (ME Hub today) and raw protobuf (other wasmd versions).
- MEC has 8 decimals: `mec_to_umec(1) == 100_000_000`.

## Testing without a chain

```toml
[dev-dependencies]
shipyard-me-id = { version = "0.1", features = ["mock"] }
```

```rust
let mut deps = shipyard_me_id::mock::mock_me_deps();
deps.querier.set_me_id("me1alice...", KycLevel::One);
```

## Toolchain

Rust 1.78, cosmwasm-std 1.5, `wasm32-unknown-unknown`, then `wasm-opt -Oz --signext-lowering --strip-debug`.
ME rejects uploads over 800 KB and any wasm with float instructions; this crate links no float code.
Keep `zeroize` at 1.8.1 and `base64ct` at 1.6.0 in your Cargo.lock:

```bash
cargo update -p zeroize --precise 1.8.1 && cargo update -p base64ct --precise 1.6.0
```

Every call was run against ME testnet: a real ME ID, a linked sub-account and an SCT bond.

MIT licence. Part of [Shipyard](https://github.com/Chibey-max/Shipyard).
