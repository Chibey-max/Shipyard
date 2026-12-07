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
    #[default]
    None,
    One,
    Two,
    Three,
    Four,
    Five,
}

impl KycLevel {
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

    pub fn as_number(&self) -> u8 {
        *self as u8
    }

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
    #[default]
    Inactive,
    Active,
}

impl DidStatus {
    pub fn from_proto_name(s: &str) -> Option<Self> {
        match s.trim() {
            "DID_STATUS_INACTIVE" | "0" => Some(DidStatus::Inactive),
            "DID_STATUS_ACTIVE" | "1" => Some(DidStatus::Active),
            _ => None,
        }
    }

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
    pub status: DidStatus,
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
    pub id: u64,
    pub account: String,
    pub principal: Coin,
    pub interest: Coin,
    pub start_time: Timestamp,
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
    pub region_id: String,
    pub name: String,
    pub creator: String,
    pub operator_address: String,
    pub nft_class_id: String,
    pub region_treasure_addr: String,
    pub deposit_interest_addr: String,
}
