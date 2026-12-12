//! Example contract for `shipyard-me-id` (RUST-08).
//!
//! Every kit call is exposed as a read-only query, so you can try the kit on
//! ME testnet without paying for transactions, and `Verify` shows the usual
//! pattern: check the sender's ME ID, then act.

pub mod contract;
pub mod msg;

#[cfg(test)]
mod tests;

pub use contract::ContractError;
