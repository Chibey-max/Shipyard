use cosmwasm_schema::cw_serde;
use cosmwasm_std::{Coin, Timestamp};

/// ME ID verification level, as stored by ME Hub's `x/did` module.
///
/// On ME testnet, `One` is "Real person" (face check in ME Pass) and `Two`
/// is "Advanced" (ID document). Levels 3 to 5 exist on chain but are unused.
/// Levels are ordered, so `level >= KycLevel::One` reads naturally.
#[cw_serde]
#[derive(Copy, Eq, PartialOrd, Ord, Hash, Default)]
pub enum KycLevel {
    /// No ME ID, or one that is not active.
    #[default]
    None,
    /// Real person: face check in ME Pass.
    One,
    /// Advanced: ID document check.
    Two,
    /// Level 3, unused on ME today.
    Three,
    /// Level 4, unused on ME today.
    Four,
    /// Level 5, unused on ME today.
    Five,
}

impl KycLevel {
    /// The level for a number from 0 to 5, or `None` for anything else.
    pub fn from_number(n: u64) -> Option<Self> {
        Some(match n {
            0 => KycLevel::None,
            1 => KycLevel::One,
            2 => KycLevel::Two,
            3 => KycLevel::Three,
            4 => KycLevel::Four,
            5 => KycLevel::Five,
            _ => return None,
        })
    }

    /// Parses the proto enum name (`KYC_LEVEL_ONE`) or a number (`"1"`).
    pub fn from_proto_name(s: &str) -> Option<Self> {
        let s = s.trim();
        if let Ok(n) = s.parse::<u64>() {
            return Self::from_number(n);
        }
        Some(match s {
            "KYC_LEVEL_NONE" => KycLevel::None,
            "KYC_LEVEL_ONE" => KycLevel::One,
            "KYC_LEVEL_TWO" => KycLevel::Two,
            "KYC_LEVEL_THREE" => KycLevel::Three,
            "KYC_LEVEL_FOUR" => KycLevel::Four,
            "KYC_LEVEL_FIVE" => KycLevel::Five,
            _ => return None,
        })
    }

    /// The level as a number from 0 to 5.
    pub fn as_number(&self) -> u8 {
        *self as u8
    }

    /// The proto enum name, for example `KYC_LEVEL_ONE`.
    pub fn proto_name(&self) -> &'static str {
        match self {
            KycLevel::None => "KYC_LEVEL_NONE",
            KycLevel::One => "KYC_LEVEL_ONE",
            KycLevel::Two => "KYC_LEVEL_TWO",
            KycLevel::Three => "KYC_LEVEL_THREE",
            KycLevel::Four => "KYC_LEVEL_FOUR",
            KycLevel::Five => "KYC_LEVEL_FIVE",
        }
    }
}

/// Whether an ME ID is active. Only `Active` ever counts as verified.
#[cw_serde]
#[derive(Copy, Eq, Hash, Default)]
pub enum DidStatus {
    /// Inactive: never counts as verified.
    #[default]
    Inactive,
    /// Active: the only status that counts.
    Active,
}

impl DidStatus {
    /// Parses the proto enum name (`DID_STATUS_ACTIVE`) or a number (`"1"`).
    pub fn from_proto_name(s: &str) -> Option<Self> {
        match s.trim() {
            "DID_STATUS_INACTIVE" | "0" => Some(DidStatus::Inactive),
            "DID_STATUS_ACTIVE" | "1" => Some(DidStatus::Active),
            _ => None,
        }
    }

    /// The proto enum name, for example `DID_STATUS_ACTIVE`.
    pub fn proto_name(&self) -> &'static str {
        match self {
            DidStatus::Inactive => "DID_STATUS_INACTIVE",
            DidStatus::Active => "DID_STATUS_ACTIVE",
        }
    }
}

/// An address's ME ID as ME Hub reports it.
#[cw_serde]
#[derive(Default)]
pub struct MeIdInfo {
    /// The ME ID's identifier. Empty when the address has no ME ID.
    pub did: String,
    /// The address that was looked up.
    pub address: String,
    /// Whether the ME ID is active.
    pub status: DidStatus,
    /// The stored level. Use `effective_level` or `meets`, which ignore inactive ME IDs.
    pub kyc_level: KycLevel,
    /// The sub-account linked to this ME ID, if any. Empty when none.
    pub sub_account: String,
}

impl MeIdInfo {
    /// The value returned for an address with no ME ID.
    pub fn none(address: impl Into<String>) -> Self {
        MeIdInfo {
            address: address.into(),
            ..Default::default()
        }
    }

    /// True when the address has an ME ID record at all.
    pub fn exists(&self) -> bool {
        !self.did.is_empty()
    }

    /// True when the address has an ME ID and it is active.
    pub fn is_active(&self) -> bool {
        self.exists() && self.status == DidStatus::Active
    }

    /// The level that counts: the stored level when active, otherwise `None`.
    pub fn effective_level(&self) -> KycLevel {
        if self.is_active() {
            self.kyc_level
        } else {
            KycLevel::None
        }
    }

    /// True when the ME ID is active and at or above `min_level`.
    pub fn meets(&self, min_level: KycLevel) -> bool {
        self.is_active() && self.kyc_level >= min_level
    }
}

/// A fixed deposit: MEC locked in ME staking until `end_time`.
#[cw_serde]
pub struct FixedDeposit {
    /// The deposit ID, unique per owner.
    pub id: u64,
    /// The owner's address.
    pub account: String,
    /// The amount locked.
    pub principal: Coin,
    /// The interest the deposit earns.
    pub interest: Coin,
    /// When the deposit was made.
    pub start_time: Timestamp,
    /// When the deposit unlocks.
    pub end_time: Timestamp,
    /// Term as ME stores it.
    pub term: i64,
    /// Interest rate exactly as returned by the chain (a decimal string).
    pub rate: String,
}

/// Region (country zone) details from ME's `wstaking` module.
///
/// Note: the `regionId` field on an ME ID record is unused by ME, so this
/// cannot be used to locate a user. Look regions up by their own ID.
#[cw_serde]
#[derive(Default)]
pub struct RegionInfo {
    /// The region ID, for example `chn`.
    pub region_id: String,
    /// Display name.
    pub name: String,
    /// The address that created the region.
    pub creator: String,
    /// The region's validator operator address (`mevaloper...`).
    pub operator_address: String,
    /// The class ID of the region's NFT.
    pub nft_class_id: String,
    /// The region treasury address.
    pub region_treasure_addr: String,
    /// The address that pays deposit interest in this region.
    pub deposit_interest_addr: String,
}
