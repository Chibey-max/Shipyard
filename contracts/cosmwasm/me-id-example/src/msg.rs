use cosmwasm_schema::{cw_serde, QueryResponses};
use cosmwasm_std::{Timestamp, Uint128};
use shipyard_me_id::KycLevel;

#[cw_serde]
pub struct InstantiateMsg {
    /// Lowest ME ID level `Verify` accepts.
    pub min_level: KycLevel,
}

#[cw_serde]
pub enum ExecuteMsg {
    /// Succeeds only when the sender has an active ME ID at `min_level` or above.
    Verify {},
    /// The same check for a sub-account: names the main address that holds the ME ID.
    VerifyAsSubAccount { main: String },
}

#[cw_serde]
#[derive(QueryResponses)]
pub enum QueryMsg {
    #[returns(ConfigResponse)]
    Config {},
    /// `me_id`: the raw ME ID record. No ME ID comes back with an empty `did`.
    #[returns(shipyard_me_id::MeIdInfo)]
    MeId { address: String },
    /// `require_me_id`: whether `address` passes, and the typed reason when not.
    #[returns(CheckResponse)]
    RequireMeId {
        address: String,
        min_level: KycLevel,
    },
    /// `require_me_id_via_main`: whether `sender` is the linked sub-account of a verified `main`.
    #[returns(CheckResponse)]
    RequireMeIdViaMain {
        main: String,
        sender: String,
        min_level: KycLevel,
    },
    /// `fixed_deposit`: one deposit by owner and ID.
    #[returns(shipyard_me_id::FixedDeposit)]
    FixedDeposit { address: String, id: u64 },
    /// `require_bond`: whether the deposit is owned, large enough and locked long enough.
    #[returns(CheckResponse)]
    RequireBond {
        address: String,
        id: u64,
        min_umec: Uint128,
        until: Timestamp,
    },
    /// `region`: a region (country zone) by ID.
    #[returns(shipyard_me_id::RegionInfo)]
    Region { region_id: String },
}

#[cw_serde]
pub struct ConfigResponse {
    pub min_level: KycLevel,
    pub verified_count: u64,
}

/// The outcome of a `require_*` check. Chain errors are returned as query
/// errors instead, so they can never be mistaken for a failed check.
#[cw_serde]
pub struct CheckResponse {
    pub ok: bool,
    /// The kit's error, for example "me1... has no ME ID". Empty when `ok`.
    pub reason: String,
}
