//! Turns ME Hub query responses into this crate's types.
//!
//! wasmd 0.43 (what ME Hub runs) returns Stargate responses as proto-JSON.
//! Older and newer wasmd versions may return raw protobuf instead. Every
//! decoder tries JSON first and falls back to protobuf, so a chain upgrade
//! does not break deployed contracts.

use std::fmt;

use cosmwasm_std::{from_json, Coin, StdError, StdResult, Timestamp, Uint128};
use serde::de::{self, Deserializer, Visitor};
use serde::Deserialize;

use crate::proto::Reader;
use crate::types::{DidStatus, FixedDeposit, KycLevel, MeIdInfo, RegionInfo};

/// A JSON value that may be a string or a number (proto-JSON writes 64-bit
/// integers and enums as strings, some encoders write numbers).
#[derive(Debug, Clone, PartialEq, Default)]
struct StrOrNum(String);

impl<'de> Deserialize<'de> for StrOrNum {
    fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        struct V;
        impl<'de> Visitor<'de> for V {
            type Value = StrOrNum;
            fn expecting(&self, f: &mut fmt::Formatter) -> fmt::Result {
                f.write_str("a string or a number")
            }
            fn visit_str<E: de::Error>(self, v: &str) -> Result<StrOrNum, E> {
                Ok(StrOrNum(v.to_string()))
            }
            fn visit_u64<E: de::Error>(self, v: u64) -> Result<StrOrNum, E> {
                Ok(StrOrNum(v.to_string()))
            }
            fn visit_i64<E: de::Error>(self, v: i64) -> Result<StrOrNum, E> {
                Ok(StrOrNum(v.to_string()))
            }
            // Every other JSON type is refused with a plain message. serde's default
            // refusal formats `de::Unexpected`, which links float printing, and ME's
            // wasm runtime rejects any contract with a float instruction in it.
            fn visit_f64<E: de::Error>(self, _: f64) -> Result<StrOrNum, E> {
                Err(E::custom("expected a string or an integer, found a float"))
            }
            fn visit_bool<E: de::Error>(self, _: bool) -> Result<StrOrNum, E> {
                Err(E::custom("expected a string or a number, found a bool"))
            }
            fn visit_unit<E: de::Error>(self) -> Result<StrOrNum, E> {
                Err(E::custom("expected a string or a number, found null"))
            }
            fn visit_none<E: de::Error>(self) -> Result<StrOrNum, E> {
                Err(E::custom("expected a string or a number, found null"))
            }
            fn visit_seq<A: de::SeqAccess<'de>>(self, _: A) -> Result<StrOrNum, A::Error> {
                Err(de::Error::custom(
                    "expected a string or a number, found a list",
                ))
            }
            fn visit_map<A: de::MapAccess<'de>>(self, _: A) -> Result<StrOrNum, A::Error> {
                Err(de::Error::custom(
                    "expected a string or a number, found an object",
                ))
            }
        }
        d.deserialize_any(V)
    }
}

fn bad(what: &str, why: impl fmt::Display) -> StdError {
    StdError::parse_err(what, why.to_string())
}

// ---------------------------------------------------------------- ME ID

#[derive(Deserialize, Default)]
struct DidInfoJson {
    #[serde(default)]
    did: String,
    #[serde(default)]
    address: String,
    #[serde(default)]
    status: Option<StrOrNum>,
    #[serde(default, rename = "kycLevel", alias = "kyc_level")]
    kyc_level: Option<StrOrNum>,
    #[serde(default, rename = "sub_account", alias = "subAccount")]
    sub_account: String,
}

#[derive(Deserialize)]
struct DidResponseJson {
    #[serde(default)]
    info: Option<DidInfoJson>,
}

fn level_from(v: &Option<StrOrNum>) -> StdResult<KycLevel> {
    match v {
        None => Ok(KycLevel::None),
        Some(s) => KycLevel::from_proto_name(&s.0)
            .ok_or_else(|| bad("MeIdInfo", format!("unknown kycLevel {}", s.0))),
    }
}

fn status_from(v: &Option<StrOrNum>) -> StdResult<DidStatus> {
    match v {
        None => Ok(DidStatus::Inactive),
        Some(s) => DidStatus::from_proto_name(&s.0)
            .ok_or_else(|| bad("MeIdInfo", format!("unknown status {}", s.0))),
    }
}

/// Decodes a `QueryDidResponse`. `queried` fills the address when the chain
/// leaves it empty.
pub(crate) fn did_response(data: &[u8], queried: &str) -> StdResult<MeIdInfo> {
    let mut info = match from_json::<DidResponseJson>(data) {
        Ok(json) => {
            let i = json.info.unwrap_or_default();
            MeIdInfo {
                did: i.did,
                address: i.address,
                status: status_from(&i.status)?,
                kyc_level: level_from(&i.kyc_level)?,
                sub_account: i.sub_account,
            }
        }
        Err(json_err) => did_response_proto(data).map_err(|proto_err| {
            bad(
                "MeIdInfo",
                format!("not JSON ({json_err}) and not protobuf ({proto_err})"),
            )
        })?,
    };
    if info.address.is_empty() {
        info.address = queried.to_string();
    }
    Ok(info)
}

fn did_response_proto(data: &[u8]) -> Result<MeIdInfo, String> {
    let mut info = MeIdInfo::default();
    let mut r = Reader::new(data);
    while let Some((field, value)) = r.next_field()? {
        if field == 1 {
            let mut ir = Reader::new(value.as_bytes()?);
            while let Some((f, v)) = ir.next_field()? {
                match f {
                    1 => info.did = v.as_string()?,
                    2 => info.address = v.as_string()?,
                    4 => {
                        info.status = match v.as_u64()? {
                            1 => DidStatus::Active,
                            _ => DidStatus::Inactive,
                        }
                    }
                    6 => {
                        let n = v.as_u64()?;
                        info.kyc_level =
                            KycLevel::from_number(n).ok_or(format!("unknown kycLevel {n}"))?
                    }
                    7 => info.sub_account = v.as_string()?,
                    _ => {} // pubkey (3), regionId (5, unused by ME), future fields
                }
            }
        }
    }
    Ok(info)
}

// ---------------------------------------------------------- fixed deposit

#[derive(Deserialize)]
struct FixedDepositJson {
    #[serde(default)]
    id: Option<StrOrNum>,
    #[serde(default)]
    account: String,
    principal: Coin,
    #[serde(default)]
    interest: Option<Coin>,
    #[serde(rename = "start_time", alias = "startTime")]
    start_time: String,
    #[serde(rename = "end_time", alias = "endTime")]
    end_time: String,
    #[serde(default)]
    term: Option<StrOrNum>,
    #[serde(default)]
    rate: String,
}

#[derive(Deserialize)]
struct FixedDepositResponseJson {
    #[serde(
        rename = "FixedDeposit",
        alias = "fixed_deposit",
        alias = "fixedDeposit"
    )]
    fixed_deposit: FixedDepositJson,
}

fn num<T: std::str::FromStr>(v: &Option<StrOrNum>, what: &str) -> StdResult<T> {
    match v {
        None => "0".parse().map_err(|_| bad(what, "bad default")),
        Some(s) => {
            s.0.trim()
                .parse()
                .map_err(|_| bad(what, format!("not a number: {}", s.0)))
        }
    }
}

pub(crate) fn fixed_deposit_response(data: &[u8]) -> StdResult<FixedDeposit> {
    match from_json::<FixedDepositResponseJson>(data) {
        Ok(json) => {
            let d = json.fixed_deposit;
            Ok(FixedDeposit {
                id: num(&d.id, "FixedDeposit.id")?,
                account: d.account,
                interest: d
                    .interest
                    .unwrap_or_else(|| Coin::new(0, d.principal.denom.clone())),
                principal: d.principal,
                start_time: parse_rfc3339(&d.start_time)?,
                end_time: parse_rfc3339(&d.end_time)?,
                term: num(&d.term, "FixedDeposit.term")?,
                rate: d.rate,
            })
        }
        Err(json_err) => fixed_deposit_proto(data).map_err(|proto_err| {
            bad(
                "FixedDeposit",
                format!("not JSON ({json_err}) and not protobuf ({proto_err})"),
            )
        }),
    }
}

fn coin_proto(b: &[u8]) -> Result<Coin, String> {
    let (mut denom, mut amount) = (String::new(), String::from("0"));
    let mut r = Reader::new(b);
    while let Some((f, v)) = r.next_field()? {
        match f {
            1 => denom = v.as_string()?,
            2 => amount = v.as_string()?,
            _ => {}
        }
    }
    let amount: u128 = amount
        .parse()
        .map_err(|_| format!("bad coin amount {amount}"))?;
    Ok(Coin {
        denom,
        amount: Uint128::new(amount),
    })
}

fn timestamp_proto(b: &[u8]) -> Result<Timestamp, String> {
    let (mut secs, mut nanos) = (0u64, 0u64);
    let mut r = Reader::new(b);
    while let Some((f, v)) = r.next_field()? {
        match f {
            1 => secs = v.as_u64()?,
            2 => nanos = v.as_u64()?,
            _ => {}
        }
    }
    Ok(Timestamp::from_seconds(secs).plus_nanos(nanos))
}

fn fixed_deposit_proto(data: &[u8]) -> Result<FixedDeposit, String> {
    let mut r = Reader::new(data);
    while let Some((field, value)) = r.next_field()? {
        if field != 1 {
            continue;
        }
        let mut d = FixedDeposit {
            id: 0,
            account: String::new(),
            principal: Coin::new(0, ""),
            interest: Coin::new(0, ""),
            start_time: Timestamp::from_seconds(0),
            end_time: Timestamp::from_seconds(0),
            term: 0,
            rate: String::new(),
        };
        let mut ir = Reader::new(value.as_bytes()?);
        while let Some((f, v)) = ir.next_field()? {
            match f {
                1 => d.id = v.as_u64()?,
                2 => d.account = v.as_string()?,
                3 => d.principal = coin_proto(v.as_bytes()?)?,
                4 => d.interest = coin_proto(v.as_bytes()?)?,
                5 => d.start_time = timestamp_proto(v.as_bytes()?)?,
                6 => d.end_time = timestamp_proto(v.as_bytes()?)?,
                7 => d.term = v.as_u64()? as i64,
                8 => d.rate = v.as_string()?,
                _ => {}
            }
        }
        return Ok(d);
    }
    Err("no FixedDeposit field".into())
}

// ------------------------------------------------------------------ region

#[derive(Deserialize, Default)]
struct RegionJson {
    #[serde(default, rename = "regionId", alias = "region_id")]
    region_id: String,
    #[serde(default)]
    name: String,
    #[serde(default)]
    creator: String,
    #[serde(default, rename = "operator_address", alias = "operatorAddress")]
    operator_address: String,
    #[serde(default, rename = "nft_class_id", alias = "nftClassId")]
    nft_class_id: String,
    #[serde(default, rename = "region_treasure_addr", alias = "regionTreasureAddr")]
    region_treasure_addr: String,
    #[serde(
        default,
        rename = "deposit_interest_addr",
        alias = "depositInterestAddr"
    )]
    deposit_interest_addr: String,
}

#[derive(Deserialize)]
struct RegionResponseJson {
    #[serde(default)]
    region: RegionJson,
}

pub(crate) fn region_response(data: &[u8]) -> StdResult<RegionInfo> {
    match from_json::<RegionResponseJson>(data) {
        Ok(json) => {
            let r = json.region;
            Ok(RegionInfo {
                region_id: r.region_id,
                name: r.name,
                creator: r.creator,
                operator_address: r.operator_address,
                nft_class_id: r.nft_class_id,
                region_treasure_addr: r.region_treasure_addr,
                deposit_interest_addr: r.deposit_interest_addr,
            })
        }
        Err(json_err) => region_proto(data).map_err(|proto_err| {
            bad(
                "RegionInfo",
                format!("not JSON ({json_err}) and not protobuf ({proto_err})"),
            )
        }),
    }
}

fn region_proto(data: &[u8]) -> Result<RegionInfo, String> {
    let mut out = RegionInfo::default();
    let mut r = Reader::new(data);
    while let Some((field, value)) = r.next_field()? {
        if field != 1 {
            continue;
        }
        let mut ir = Reader::new(value.as_bytes()?);
        while let Some((f, v)) = ir.next_field()? {
            match f {
                1 => out.region_id = v.as_string()?,
                2 => out.name = v.as_string()?,
                3 => out.creator = v.as_string()?,
                4 => out.operator_address = v.as_string()?,
                5 => out.nft_class_id = v.as_string()?,
                6 => out.region_treasure_addr = v.as_string()?,
                8 => out.deposit_interest_addr = v.as_string()?,
                _ => {}
            }
        }
    }
    Ok(out)
}

// -------------------------------------------------------------- timestamps

/// Days since 1970-01-01 for a civil date (Howard Hinnant's algorithm).
fn days_from_civil(y: i64, m: u32, d: u32) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = y - era * 400;
    let mp = (m as i64 + 9) % 12;
    let doy = (153 * mp + 2) / 5 + d as i64 - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146097 + doe - 719468
}

/// Civil date for days since 1970-01-01.
pub(crate) fn civil_from_days(z: i64) -> (i64, u32, u32) {
    let z = z + 719468;
    let era = if z >= 0 { z } else { z - 146096 } / 146097;
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    (if m <= 2 { y + 1 } else { y }, m, d)
}

/// Parses an RFC 3339 timestamp such as `2026-12-07T10:00:00Z` or
/// `2026-12-07T10:00:00.123456789+01:00`.
pub(crate) fn parse_rfc3339(s: &str) -> StdResult<Timestamp> {
    let err = || bad("Timestamp", format!("not an RFC 3339 time: {s}"));
    let b = s.trim().as_bytes();
    if b.len() < 20
        || b[4] != b'-'
        || b[7] != b'-'
        || !(b[10] == b'T' || b[10] == b't' || b[10] == b' ')
    {
        return Err(err());
    }
    let n = |r: std::ops::Range<usize>| -> StdResult<i64> {
        std::str::from_utf8(&b[r])
            .ok()
            .and_then(|x| x.parse().ok())
            .ok_or_else(err)
    };
    let (y, mo, d) = (n(0..4)?, n(5..7)? as u32, n(8..10)? as u32);
    let (h, mi, sec) = (n(11..13)?, n(14..16)?, n(17..19)?);
    if !(1..=12).contains(&mo) || !(1..=31).contains(&d) || h > 23 || mi > 59 || sec > 60 {
        return Err(err());
    }
    let mut i = 19;
    let mut nanos: u64 = 0;
    if b.get(i) == Some(&b'.') {
        i += 1;
        let start = i;
        while i < b.len() && b[i].is_ascii_digit() {
            i += 1;
        }
        let frac = &b[start..i];
        if frac.is_empty() {
            return Err(err());
        }
        for (k, c) in frac.iter().take(9).enumerate() {
            nanos += (c - b'0') as u64 * 10u64.pow(8 - k as u32);
        }
    }
    let offset_secs: i64 = match b.get(i) {
        Some(b'Z') | Some(b'z') if i + 1 == b.len() => 0,
        Some(sign @ (b'+' | b'-')) if i + 6 == b.len() && b[i + 3] == b':' => {
            let oh = n(i + 1..i + 3)?;
            let om = n(i + 4..i + 6)?;
            let o = oh * 3600 + om * 60;
            if *sign == b'+' {
                o
            } else {
                -o
            }
        }
        _ => return Err(err()),
    };
    let secs = days_from_civil(y, mo, d) * 86400 + h * 3600 + mi * 60 + sec - offset_secs;
    if secs < 0 {
        return Err(err());
    }
    Ok(Timestamp::from_seconds(secs as u64).plus_nanos(nanos))
}

/// Formats a timestamp as RFC 3339 in UTC, as proto-JSON does.
#[allow(dead_code)]
pub(crate) fn format_rfc3339(t: Timestamp) -> String {
    let secs = t.seconds() as i64;
    let (y, m, d) = civil_from_days(secs.div_euclid(86400));
    let rem = secs.rem_euclid(86400);
    let base = format!(
        "{y:04}-{m:02}-{d:02}T{:02}:{:02}:{:02}",
        rem / 3600,
        rem % 3600 / 60,
        rem % 60
    );
    match t.subsec_nanos() {
        0 => format!("{base}Z"),
        n => format!("{base}.{n:09}Z"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_rfc3339() {
        assert_eq!(
            parse_rfc3339("1970-01-01T00:00:00Z").unwrap(),
            Timestamp::from_seconds(0)
        );
        assert_eq!(
            parse_rfc3339("2026-12-07T10:00:00Z").unwrap(),
            Timestamp::from_seconds(1_796_637_600)
        );
        assert_eq!(
            parse_rfc3339("2026-12-07T11:00:00.5+01:00").unwrap(),
            Timestamp::from_seconds(1_796_637_600).plus_nanos(500_000_000)
        );
        assert!(parse_rfc3339("2026-12-07").is_err());
        assert!(parse_rfc3339("2026-13-07T10:00:00Z").is_err());
    }

    #[test]
    fn formats_and_round_trips() {
        let t = Timestamp::from_seconds(1_796_637_600);
        assert_eq!(format_rfc3339(t), "2026-12-07T10:00:00Z");
        for secs in [0u64, 951_782_400, 1_709_164_800, 4_102_444_800] {
            let t = Timestamp::from_seconds(secs).plus_nanos(123);
            assert_eq!(parse_rfc3339(&format_rfc3339(t)).unwrap(), t);
        }
    }

    #[test]
    fn did_json_accepts_strings_and_numbers() {
        let s = br#"{"info":{"did":"d1","address":"me1a","pubkey":"","status":"DID_STATUS_ACTIVE","regionId":"","kycLevel":"KYC_LEVEL_TWO","sub_account":"0xab"}}"#;
        let i = did_response(s, "me1a").unwrap();
        assert_eq!(
            (i.status, i.kyc_level, i.sub_account.as_str()),
            (DidStatus::Active, KycLevel::Two, "0xab")
        );

        let n = br#"{"info":{"did":"d1","status":1,"kyc_level":1}}"#;
        let i = did_response(n, "me1b").unwrap();
        assert_eq!(
            (i.status, i.kyc_level, i.address.as_str()),
            (DidStatus::Active, KycLevel::One, "me1b")
        );
    }

    #[test]
    fn did_rejects_garbage() {
        assert!(did_response(br#"{"info":{"kycLevel":"KYC_LEVEL_NINE"}}"#, "x").is_err());
        assert!(did_response(&[0xff, 0xff, 0xff], "x").is_err());
    }
}
