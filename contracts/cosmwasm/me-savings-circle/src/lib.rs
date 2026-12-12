//! Shipyard template: a savings circle (rotating savings) for verified people.
//!
//! Each member holds an active ME ID (one seat per person) and backs their
//! promise with a fixed deposit: MEC locked in ME staking that must stay
//! locked until the circle ends. Every round each member pays the same
//! contribution and one member, in join order, receives the pot.
//!
//! ME only lets contracts read one fixed deposit by owner and ID, so members
//! name their deposit ID when they join. Wallets find their IDs off-chain at
//! `GET /metaearth/wstaking/fixed_deposit_by_acct/{account}/NOT_EXPIRED`.
//!
//! A contract cannot seize a fixed deposit, so the bond is proof of
//! commitment, not collateral. A member who misses a round is marked as
//! defaulted, drops out of later rounds and loses their turn; the money paid
//! in during a defaulter's own round goes back to the people who paid it.

pub mod contract;
pub mod msg;
pub mod state;

#[cfg(test)]
mod tests;

pub use contract::ContractError;
