use cosmwasm_schema::{cw_serde, QueryResponses};
use cosmwasm_std::{Timestamp, Uint128};
use shipyard_me_id::KycLevel;

#[cw_serde]
pub struct InstantiateMsg {
    /// Lowest ME ID level a member needs.
    pub min_level: KycLevel,
    /// What every member pays each round, in umec (1 MEC = 100,000,000 umec).
    pub contribution: Uint128,
    /// Circle size, 2 to 50. The circle starts when it is full.
    pub max_members: u32,
    /// Length of one round in seconds (at least 60).
    pub round_seconds: u64,
    /// Smallest fixed deposit a member must hold, in umec.
    pub bond_min: Uint128,
}

#[cw_serde]
pub enum ExecuteMsg {
    /// Take a seat, naming the ID of a fixed deposit you own as your bond.
    Join { deposit_id: u64 },
    /// Give up your seat before the circle starts.
    Leave {},
    /// Pay this round's contribution (send exactly `contribution` umec).
    Contribute {},
    /// After a round's deadline: mark members who did not pay as defaulted and settle the round.
    CloseRound {},
}

#[cw_serde]
#[derive(QueryResponses)]
pub enum QueryMsg {
    #[returns(ConfigResponse)]
    Config {},
    #[returns(CircleResponse)]
    Circle {},
    #[returns(MemberResponse)]
    Member { address: String },
}

#[cw_serde]
pub enum CircleStatus {
    Filling,
    Running,
    Finished,
}

#[cw_serde]
pub struct Member {
    pub address: String,
    pub did: String,
    pub deposit_id: u64,
    pub defaulted: bool,
    /// Total umec this member has received from the pot.
    pub received: Uint128,
}

#[cw_serde]
pub struct ConfigResponse {
    pub min_level: KycLevel,
    pub contribution: Uint128,
    pub max_members: u32,
    pub round_seconds: u64,
    pub bond_min: Uint128,
}

#[cw_serde]
pub struct CircleResponse {
    pub status: CircleStatus,
    pub round: u32,
    /// Who receives this round's pot (None unless running).
    pub recipient: Option<String>,
    /// When the current round can be closed (None unless running).
    pub round_deadline: Option<Timestamp>,
    pub collected: Uint128,
    /// Members in turn order.
    pub members: Vec<Member>,
}

#[cw_serde]
pub struct MemberResponse {
    pub member: Option<Member>,
    /// Whether the member has paid in the current round.
    pub paid_this_round: bool,
}
