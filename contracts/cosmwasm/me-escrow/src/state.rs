use cosmwasm_schema::cw_serde;
use cw_storage_plus::{Item, Map};
use shipyard_me_id::KycLevel;

use crate::msg::Escrow;

#[cw_serde]
pub struct Config {
    pub min_level: KycLevel,
    /// Number of deals ever opened; also the next deal's id.
    pub escrow_count: u64,
}

pub const CONFIG: Item<Config> = Item::new("config");
/// id -> deal
pub const ESCROWS: Map<u64, Escrow> = Map::new("escrows");
