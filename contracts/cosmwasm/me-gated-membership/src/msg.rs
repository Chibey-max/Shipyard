use cosmwasm_schema::{cw_serde, QueryResponses};
use shipyard_me_id::KycLevel;

#[cw_serde]
pub struct InstantiateMsg {
    /// Lowest ME ID level allowed to join. Testnet uses One (Real person) and Two (Advanced).
    pub min_level: KycLevel,
}

#[cw_serde]
pub enum ExecuteMsg {
    /// Join with the sender's own ME ID.
    Join {},
    /// Join from a sub-account, naming the main address that holds the ME ID.
    JoinAsSubAccount { main: String },
    /// Give up your seat.
    Leave {},
}

#[cw_serde]
#[derive(QueryResponses)]
pub enum QueryMsg {
    #[returns(ConfigResponse)]
    Config {},
    #[returns(MemberResponse)]
    Member { address: String },
    #[returns(MembersResponse)]
    Members {
        start_after: Option<String>,
        limit: Option<u32>,
    },
}

#[cw_serde]
pub struct ConfigResponse {
    pub min_level: KycLevel,
    pub member_count: u64,
}

#[cw_serde]
pub struct MemberResponse {
    pub member: Option<Member>,
}

#[cw_serde]
pub struct Member {
    pub address: String,
    pub did: String,
    pub level: KycLevel,
    pub joined_at: u64,
}

#[cw_serde]
pub struct MembersResponse {
    pub members: Vec<Member>,
}
