use cosmwasm_std::{StdError, Timestamp, Uint128};
use thiserror::Error;

use crate::types::KycLevel;

/// Why an ME ID or bond check failed. Each case is separate so a contract
/// can show users exactly what to fix.
#[derive(Error, Debug, PartialEq)]
pub enum MeIdError {
    /// The chain query itself failed (node error, bad response). Never treated
    /// as "verified" and never treated as "no ME ID".
    #[error("{0}")]
    Std(#[from] StdError),

    #[error("{address} has no ME ID")]
    NotFound { address: String },

    #[error("the ME ID of {address} is inactive")]
    Inactive { address: String },

    #[error("ME ID level too low: has {have:?}, needs {need:?}")]
    LevelTooLow { have: KycLevel, need: KycLevel },

    #[error("{sender} is not the sub-account linked to the ME ID of {main}")]
    NotSubAccount { main: String, sender: String },

    #[error("fixed deposit {id} belongs to {owner}, not {address}")]
    DepositNotOwned {
        id: u64,
        owner: String,
        address: String,
    },

    #[error("bond must be in umec, found {denom}")]
    WrongDenom { denom: String },

    #[error("bond too small: {have} umec, needs {need} umec")]
    BondTooSmall { have: Uint128, need: Uint128 },

    #[error("bond unlocks at {unlocks}, needs to stay locked until {until}")]
    BondUnlocksTooEarly {
        unlocks: Timestamp,
        until: Timestamp,
    },
}
