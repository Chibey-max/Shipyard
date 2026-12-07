//! Shipyard template: an escrow between two verified people.
//!
//! A buyer locks MEC for a seller. Both must hold an active ME ID at the
//! configured level when the deal is opened, and the seller must still hold
//! one when the money is released. The buyer releases the payment; the seller
//! can refund at any time; the buyer can reclaim it after the deadline.

pub mod contract;
pub mod msg;
pub mod state;

#[cfg(test)]
mod tests;

pub use contract::ContractError;
