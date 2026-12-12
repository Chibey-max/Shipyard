use cosmwasm_schema::cw_serde;
use cosmwasm_std::{Timestamp, Uint128};
use cw_storage_plus::{Item, Map};
use shipyard_me_id::KycLevel;

use crate::msg::{CircleStatus, Member};

#[cw_serde]
pub struct Config {
    pub min_level: KycLevel,
    pub contribution: Uint128,
    pub max_members: u32,
    pub round_seconds: u64,
    pub bond_min: Uint128,
}

#[cw_serde]
pub struct Circle {
    pub status: CircleStatus,
    /// Index into MEMBERS of this round's recipient.
    pub round: u32,
    pub round_started: Timestamp,
    pub collected: Uint128,
    /// Members (not defaulted) who have paid this round.
    pub paid_count: u32,
}

pub const CONFIG: Item<Config> = Item::new("config");
pub const CIRCLE: Item<Circle> = Item::new("circle");
/// Members in turn order. At most 50, so a Vec is fine.
pub const MEMBERS: Item<Vec<Member>> = Item::new("members");
/// ME ID (DID) -> address holding its seat. One seat per person.
pub const SEATS: Map<&str, String> = Map::new("seats");
/// (round, address) -> paid
pub const PAID: Map<(u32, &str), bool> = Map::new("paid");
