//! # shipyard-me-id
//!
//! ME ID for CosmWasm contracts on ME Network, in one call.
//!
//! ME ID is ME Network's on-chain proof that a wallet belongs to a real
//! person who passed verification in the ME Pass app. This crate reads it
//! from ME Hub with the error handling done right:
//!
//! - Only an **active** ME ID counts as verified.
//! - "No ME ID" (`codespace: did, code: 111`) is reported as level `None`.
//!   Every other chain error is returned as an error, never as verified and
//!   never as "no ME ID".
//! - Responses are read as proto-JSON (what ME Hub's wasmd returns) or raw
//!   protobuf, so a chain upgrade does not break your contract.
//!
//! ```ignore
//! use shipyard_me_id::{require_me_id, KycLevel};
//!
//! pub fn join(deps: DepsMut, info: MessageInfo) -> Result<Response, ContractError> {
//!     require_me_id(&deps.querier, info.sender.as_str(), KycLevel::One)?;
//!     // only verified people reach this line
//!     Ok(Response::new().add_attribute("action", "join"))
//! }
//! ```
//!
//! ME Hub lets contracts make exactly three queries, and this crate wraps
//! all three: [`me_id`], [`fixed_deposit`] and [`region`].
//!
//! Test without a chain using [`mock::MockMeQuerier`] (feature `mock`).
#![deny(missing_docs)]

mod decode;
mod error;
mod proto;
mod query;
mod types;

#[cfg(any(test, feature = "mock"))]
pub mod mock;

#[cfg(test)]
mod tests;

pub use error::MeIdError;
pub use query::{
    fixed_deposit, is_did_not_found, me_id, mec_to_umec, region, require_bond, require_me_id,
    require_me_id_via_main, DID_QUERY_PATH, FIXED_DEPOSIT_QUERY_PATH, MEC_DECIMALS, MEC_DENOM,
    REGION_QUERY_PATH,
};
pub use types::{DidStatus, FixedDeposit, KycLevel, MeIdInfo, RegionInfo};
