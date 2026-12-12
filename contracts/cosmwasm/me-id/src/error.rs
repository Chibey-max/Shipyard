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

    /// The address has no ME ID (`codespace: did, code: 111` on chain).
    #[error("{address} has no ME ID")]
    NotFound {
        /// The address that was checked.
        address: String,
    },

    /// The address has an ME ID, but it is not active, so it does not count.
    #[error("the ME ID of {address} is inactive")]
    Inactive {
        /// The address that was checked.
        address: String,
    },

    /// The ME ID is active but below the level the contract asks for.
    #[error("ME ID level too low: has {have:?}, needs {need:?}")]
    LevelTooLow {
        /// The level the ME ID has.
        have: KycLevel,
        /// The level the contract asked for.
        need: KycLevel,
    },

    /// `sender` is not the sub-account linked to the ME ID held by `main`.
    #[error("{sender} is not the sub-account linked to the ME ID of {main}")]
    NotSubAccount {
        /// The main address named by the caller.
        main: String,
        /// The address that sent the message.
        sender: String,
    },

    /// The fixed deposit exists but belongs to someone else.
    #[error("fixed deposit {id} belongs to {owner}, not {address}")]
    DepositNotOwned {
        /// The fixed deposit ID.
        id: u64,
        /// The address that owns the deposit.
        owner: String,
        /// The address that was checked.
        address: String,
    },

    /// The deposit is not in umec.
    #[error("bond must be in umec, found {denom}")]
    WrongDenom {
        /// The denom the deposit holds.
        denom: String,
    },

    /// The deposit holds less than the contract asks for.
    #[error("bond too small: {have} umec, needs {need} umec")]
    BondTooSmall {
        /// The deposit's principal in umec.
        have: Uint128,
        /// The minimum the contract asked for, in umec.
        need: Uint128,
    },

    /// The deposit unlocks before the time the contract needs it locked until.
    #[error("bond unlocks at {unlocks}, needs to stay locked until {until}")]
    BondUnlocksTooEarly {
        /// When the deposit unlocks.
        unlocks: Timestamp,
        /// When the contract needs it to stay locked until.
        until: Timestamp,
    },
}
