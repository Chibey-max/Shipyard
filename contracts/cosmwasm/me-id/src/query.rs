use cosmwasm_std::{
    to_json_vec, Api, Binary, ContractResult, Empty, QuerierWrapper, QueryRequest, StdError,
    StdResult, SystemResult, Timestamp, Uint128,
};

use crate::decode;
use crate::error::MeIdError;
use crate::proto;
use crate::types::{FixedDeposit, KycLevel, MeIdInfo, RegionInfo};

/// The ME ID query. One of only three queries ME Hub lets contracts make
/// (see `app/keepers/wasm_me_query.go` in openmetaearth/me-hub).
pub const DID_QUERY_PATH: &str = "/metaearth.did.Query/Did";
/// The fixed deposit query contracts may make: one deposit, by owner and ID.
/// ME does not let contracts list all deposits of an address.
pub const FIXED_DEPOSIT_QUERY_PATH: &str = "/metaearth.wstaking.Query/FixedDepositForSctPrompt";
/// The region (country zone) query.
pub const REGION_QUERY_PATH: &str = "/metaearth.wstaking.Query/Region";

/// MEC's base denomination.
pub const MEC_DENOM: &str = "umec";
/// MEC has 8 decimals, not 18: 1 MEC = 100,000,000 umec.
pub const MEC_DECIMALS: u32 = 8;

/// Runs a Stargate query and returns the raw response bytes, or the error
/// message the chain sent back.
fn stargate(q: &QuerierWrapper, path: &str, data: Vec<u8>) -> StdResult<Result<Binary, String>> {
    let request: QueryRequest<Empty> = QueryRequest::Stargate {
        path: path.to_string(),
        data: Binary::from(data),
    };
    let raw = to_json_vec(&request)?;
    match q.raw_query(&raw) {
        SystemResult::Err(e) => Err(StdError::generic_err(format!("Querier system error: {e}"))),
        SystemResult::Ok(ContractResult::Err(msg)) => Ok(Err(msg)),
        SystemResult::Ok(ContractResult::Ok(bin)) => Ok(Ok(bin)),
    }
}

/// True when the chain's error means "this address has no ME ID".
///
/// wasmd redacts module errors to `codespace: did, code: 111`; the full text
/// is `DID not found`. Anything else is a real failure.
pub fn is_did_not_found(msg: &str) -> bool {
    let m = msg.to_ascii_lowercase();
    (m.contains("codespace: did") && m.contains("code: 111")) || m.contains("did not found")
}

/// Reads an address's ME ID.
///
/// An address with no ME ID returns `Ok` with `kyc_level: None` and an empty
/// `did`. Any other failure is an error and is never treated as verified or
/// as "no ME ID".
pub fn me_id(q: &QuerierWrapper, addr: &str) -> StdResult<MeIdInfo> {
    let mut req = Vec::new();
    proto::put_string(&mut req, 1, addr);
    match stargate(q, DID_QUERY_PATH, req)? {
        Ok(bin) => decode::did_response(bin.as_slice(), addr),
        Err(msg) if is_did_not_found(&msg) => Ok(MeIdInfo::none(addr)),
        Err(msg) => Err(StdError::generic_err(format!("ME ID query failed: {msg}"))),
    }
}

/// Fails unless `addr` has an ACTIVE ME ID at or above `min_level`.
///
/// ```ignore
/// require_me_id(&deps.querier, info.sender.as_str(), KycLevel::One)?;
/// ```
pub fn require_me_id(
    q: &QuerierWrapper,
    addr: &str,
    min_level: KycLevel,
) -> Result<MeIdInfo, MeIdError> {
    let info = me_id(q, addr)?;
    check(&info, addr, min_level)?;
    Ok(info)
}

fn check(info: &MeIdInfo, addr: &str, min_level: KycLevel) -> Result<(), MeIdError> {
    if !info.exists() {
        return Err(MeIdError::NotFound {
            address: addr.to_string(),
        });
    }
    if !info.is_active() {
        return Err(MeIdError::Inactive {
            address: addr.to_string(),
        });
    }
    if info.kyc_level < min_level {
        return Err(MeIdError::LevelTooLow {
            have: info.kyc_level,
            need: min_level,
        });
    }
    Ok(())
}

/// For senders that are a sub-account of an ME ID holder.
///
/// ME's ME ID query only answers for the main address, so a contract cannot
/// look a sub-account up directly. Instead the caller names the main address,
/// and this checks that the main address has an active ME ID at `min_level`
/// AND that its linked sub-account is `sender`.
pub fn require_me_id_via_main(
    q: &QuerierWrapper,
    api: &dyn Api,
    main_addr: &str,
    sender: &str,
    min_level: KycLevel,
) -> Result<MeIdInfo, MeIdError> {
    let info = require_me_id(q, main_addr, min_level)?;
    if !same_account(api, &info.sub_account, sender) {
        return Err(MeIdError::NotSubAccount {
            main: main_addr.to_string(),
            sender: sender.to_string(),
        });
    }
    Ok(info)
}

/// Compares two account strings that may be bech32 (`me1...`) or 0x hex.
fn same_account(api: &dyn Api, a: &str, b: &str) -> bool {
    if a.is_empty() || b.is_empty() {
        return false;
    }
    if a.eq_ignore_ascii_case(b) {
        return true;
    }
    match (account_bytes(api, a), account_bytes(api, b)) {
        (Some(x), Some(y)) => x == y,
        _ => false,
    }
}

fn account_bytes(api: &dyn Api, s: &str) -> Option<Vec<u8>> {
    if let Some(hex) = s.strip_prefix("0x").or_else(|| s.strip_prefix("0X")) {
        return decode_hex(hex);
    }
    api.addr_canonicalize(s).ok().map(|c| c.to_vec())
}

fn decode_hex(s: &str) -> Option<Vec<u8>> {
    if s.len() % 2 != 0 {
        return None;
    }
    (0..s.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(s.get(i..i + 2)?, 16).ok())
        .collect()
}

/// Reads one fixed deposit by its owner and ID.
pub fn fixed_deposit(q: &QuerierWrapper, addr: &str, id: u64) -> StdResult<FixedDeposit> {
    let mut req = Vec::new();
    proto::put_string(&mut req, 1, addr);
    proto::put_uint(&mut req, 2, id);
    match stargate(q, FIXED_DEPOSIT_QUERY_PATH, req)? {
        Ok(bin) => decode::fixed_deposit_response(bin.as_slice()),
        Err(msg) => Err(StdError::generic_err(format!(
            "fixed deposit query failed: {msg}"
        ))),
    }
}

/// Fails unless fixed deposit `id` belongs to `addr`, holds at least
/// `min_umec` of MEC, and stays locked until at least `until`.
/// Use it to require a bond (stake) from a user.
pub fn require_bond(
    q: &QuerierWrapper,
    addr: &str,
    id: u64,
    min_umec: Uint128,
    until: Timestamp,
) -> Result<FixedDeposit, MeIdError> {
    let d = fixed_deposit(q, addr, id)?;
    if !d.account.is_empty() && d.account != addr {
        return Err(MeIdError::DepositNotOwned {
            id,
            owner: d.account,
            address: addr.to_string(),
        });
    }
    if d.principal.denom != MEC_DENOM {
        return Err(MeIdError::WrongDenom {
            denom: d.principal.denom,
        });
    }
    if d.principal.amount < min_umec {
        return Err(MeIdError::BondTooSmall {
            have: d.principal.amount,
            need: min_umec,
        });
    }
    if d.end_time < until {
        return Err(MeIdError::BondUnlocksTooEarly {
            unlocks: d.end_time,
            until,
        });
    }
    Ok(d)
}

/// Reads a region (country zone) by its ID.
pub fn region(q: &QuerierWrapper, region_id: &str) -> StdResult<RegionInfo> {
    let mut req = Vec::new();
    proto::put_string(&mut req, 1, region_id);
    match stargate(q, REGION_QUERY_PATH, req)? {
        Ok(bin) => decode::region_response(bin.as_slice()),
        Err(msg) => Err(StdError::generic_err(format!("region query failed: {msg}"))),
    }
}

/// Converts whole MEC to umec (8 decimals).
pub fn mec_to_umec(mec: u128) -> Uint128 {
    Uint128::new(mec) * Uint128::new(10u128.pow(MEC_DECIMALS))
}
