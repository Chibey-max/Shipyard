//! Shipyard template: a membership list that only verified people can join,
//! with one seat per ME ID. Built on `shipyard-me-id`.

pub mod contract;
pub mod msg;
pub mod state;

pub use contract::ContractError;
