use cosmwasm_schema::cw_serde;
use cw_storage_plus::{Item, Map};
use shipyard_me_id::KycLevel;

use crate::msg::Member;

#[cw_serde]
pub struct Config {
    pub min_level: KycLevel,
    pub member_count: u64,
}

pub const CONFIG: Item<Config> = Item::new("config");
/// address -> member
pub const MEMBERS: Map<&str, Member> = Map::new("members");
/// ME ID (DID) -> address holding its seat. One seat per person.
pub const SEATS: Map<&str, String> = Map::new("seats");
