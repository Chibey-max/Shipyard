use cosmwasm_schema::{cw_serde, QueryResponses};
use cosmwasm_std::{Timestamp, Uint128};
use shipyard_me_id::KycLevel;

#[cw_serde]
pub struct InstantiateMsg {
    /// Lowest ME ID level both sides need. Testnet uses One (Real person) and Two (Advanced).
    pub min_level: KycLevel,
}

#[cw_serde]
pub enum ExecuteMsg {
    /// Open a deal: send the payment in umec with this message. The sender is the buyer.
    Create {
        seller: String,
        /// What the payment is for, shown to both sides (at most 280 characters).
        description: String,
        /// After this time the buyer may reclaim the payment.
        deadline: Timestamp,
    },
    /// Buyer: pay the seller.
    Release { id: u64 },
    /// Seller at any time, or buyer after the deadline: return the payment to the buyer.
    Refund { id: u64 },
}

#[cw_serde]
#[derive(QueryResponses)]
pub enum QueryMsg {
    #[returns(ConfigResponse)]
    Config {},
    #[returns(EscrowResponse)]
    Escrow { id: u64 },
    /// Deals in id order, optionally only those where `party` is buyer or seller.
    #[returns(EscrowsResponse)]
    Escrows {
        party: Option<String>,
        start_after: Option<u64>,
        limit: Option<u32>,
    },
}

#[cw_serde]
pub enum EscrowStatus {
    Open,
    Released,
    Refunded,
}

#[cw_serde]
pub struct Escrow {
    pub id: u64,
    pub buyer: String,
    pub seller: String,
    pub amount: Uint128,
    pub description: String,
    pub deadline: Timestamp,
    pub created_at: Timestamp,
    pub status: EscrowStatus,
}

#[cw_serde]
pub struct ConfigResponse {
    pub min_level: KycLevel,
    pub escrow_count: u64,
}

#[cw_serde]
pub struct EscrowResponse {
    pub escrow: Option<Escrow>,
}

#[cw_serde]
pub struct EscrowsResponse {
    pub escrows: Vec<Escrow>,
}
