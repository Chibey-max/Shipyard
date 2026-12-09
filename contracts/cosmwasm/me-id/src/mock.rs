//! A mock ME Hub for unit tests. Enable with the `mock` feature.
//!
//! ```ignore
//! let mut deps = mock_me_deps();
//! deps.querier.set_me_id("me1alice", KycLevel::One);
//! ```

use std::collections::HashMap;
use std::marker::PhantomData;

use cosmwasm_std::testing::{MockApi, MockQuerier, MockStorage};
use cosmwasm_std::{
    from_json, to_json_binary, Binary, ContractResult, Empty, OwnedDeps, Querier, QuerierResult,
    QueryRequest, SystemError, SystemResult,
};
use serde::Serialize;

use crate::decode::format_rfc3339;
use crate::proto::{self, Reader};
use crate::query::{DID_QUERY_PATH, FIXED_DEPOSIT_QUERY_PATH, REGION_QUERY_PATH};
use crate::types::{DidStatus, FixedDeposit, KycLevel, MeIdInfo, RegionInfo};

/// How the mock answers. ME Hub (wasmd 0.43) answers with proto-JSON; other
/// wasmd versions answer with raw protobuf. Tests should cover both.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Encoding {
    /// Proto-JSON, as ME Hub answers.
    ProtoJson,
    /// Raw protobuf bytes.
    Protobuf,
}

/// The error text wasmd gives a contract when an address has no ME ID.
pub const DID_NOT_FOUND_ERROR: &str = "codespace: did, code: 111";

/// A querier that answers ME Hub's ME ID, fixed deposit and region queries
/// from data you set, and passes everything else to `base`.
pub struct MockMeQuerier {
    /// The standard mock querier for bank, wasm and other queries.
    pub base: MockQuerier<Empty>,
    /// How ME queries are answered. Proto-JSON by default.
    pub encoding: Encoding,
    me_ids: HashMap<String, MeIdInfo>,
    deposits: HashMap<(String, u64), FixedDeposit>,
    regions: HashMap<String, RegionInfo>,
    /// When set, every ME query fails with this message (simulates a node error).
    pub fail_with: Option<String>,
}

impl Default for MockMeQuerier {
    fn default() -> Self {
        MockMeQuerier {
            base: MockQuerier::new(&[]),
            encoding: Encoding::ProtoJson,
            me_ids: HashMap::new(),
            deposits: HashMap::new(),
            regions: HashMap::new(),
            fail_with: None,
        }
    }
}

impl MockMeQuerier {
    /// An empty querier: no ME IDs, deposits or regions, answering in proto-JSON.
    pub fn new() -> Self {
        Self::default()
    }

    /// Gives `addr` an active ME ID at `level`.
    pub fn set_me_id(&mut self, addr: &str, level: KycLevel) -> &mut Self {
        self.set_me_id_info(MeIdInfo {
            did: format!("did:me:{addr}"),
            address: addr.to_string(),
            status: DidStatus::Active,
            kyc_level: level,
            sub_account: String::new(),
        })
    }

    /// Stores a full ME ID record (for inactive IDs, sub-accounts, and so on).
    pub fn set_me_id_info(&mut self, info: MeIdInfo) -> &mut Self {
        self.me_ids.insert(info.address.clone(), info);
        self
    }

    /// Stores a fixed deposit under its owner and ID.
    pub fn set_fixed_deposit(&mut self, deposit: FixedDeposit) -> &mut Self {
        self.deposits
            .insert((deposit.account.clone(), deposit.id), deposit);
        self
    }

    /// Stores a region under its ID.
    pub fn set_region(&mut self, region: RegionInfo) -> &mut Self {
        self.regions.insert(region.region_id.clone(), region);
        self
    }

    fn answer(&self, path: &str, data: &[u8]) -> Result<Vec<u8>, String> {
        if let Some(msg) = &self.fail_with {
            return Err(msg.clone());
        }
        let fields = read_fields(data)?;
        let text = |n: u32| {
            fields
                .iter()
                .find(|(f, _)| *f == n)
                .map(|(_, v)| v.clone())
                .unwrap_or_default()
        };
        match path {
            DID_QUERY_PATH => {
                let addr = String::from_utf8(text(1)).map_err(|e| e.to_string())?;
                let info = self
                    .me_ids
                    .get(&addr)
                    .ok_or_else(|| DID_NOT_FOUND_ERROR.to_string())?;
                Ok(self.encode_did(info))
            }
            FIXED_DEPOSIT_QUERY_PATH => {
                let addr = String::from_utf8(text(1)).map_err(|e| e.to_string())?;
                let id = fields
                    .iter()
                    .find(|(f, _)| *f == 2)
                    .map(|(_, v)| v.iter().rev().fold(0u64, |a, b| (a << 8) | *b as u64))
                    .unwrap_or(0);
                let d = self.deposits.get(&(addr, id)).ok_or_else(|| {
                    "codespace: wstaking, code: 1: fixed deposit not found".to_string()
                })?;
                Ok(self.encode_deposit(d))
            }
            REGION_QUERY_PATH => {
                let id = String::from_utf8(text(1)).map_err(|e| e.to_string())?;
                let r = self
                    .regions
                    .get(&id)
                    .ok_or_else(|| "codespace: wstaking, code: 2: region not found".to_string())?;
                Ok(self.encode_region(r))
            }
            other => Err(format!("Unsupported query type: '{other}'")),
        }
    }

    fn encode_did(&self, i: &MeIdInfo) -> Vec<u8> {
        match self.encoding {
            Encoding::ProtoJson => {
                #[derive(Serialize)]
                struct Info<'a> {
                    did: &'a str,
                    address: &'a str,
                    pubkey: &'a str,
                    status: &'a str,
                    #[serde(rename = "regionId")]
                    region_id: &'a str,
                    #[serde(rename = "kycLevel")]
                    kyc_level: &'a str,
                    sub_account: &'a str,
                }
                #[derive(Serialize)]
                struct Resp<'a> {
                    info: Info<'a>,
                }
                to_json_binary(&Resp {
                    info: Info {
                        did: &i.did,
                        address: &i.address,
                        pubkey: "",
                        status: i.status.proto_name(),
                        region_id: "",
                        kyc_level: i.kyc_level.proto_name(),
                        sub_account: &i.sub_account,
                    },
                })
                .unwrap()
                .to_vec()
            }
            Encoding::Protobuf => {
                let mut inner = Vec::new();
                proto::put_string(&mut inner, 1, &i.did);
                proto::put_string(&mut inner, 2, &i.address);
                proto::put_uint(
                    &mut inner,
                    4,
                    if i.status == DidStatus::Active { 1 } else { 0 },
                );
                proto::put_uint(&mut inner, 6, i.kyc_level.as_number() as u64);
                proto::put_string(&mut inner, 7, &i.sub_account);
                let mut out = Vec::new();
                proto::put_message(&mut out, 1, &inner);
                out
            }
        }
    }

    fn encode_deposit(&self, d: &FixedDeposit) -> Vec<u8> {
        match self.encoding {
            Encoding::ProtoJson => {
                let json = format!(
                    r#"{{"FixedDeposit":{{"id":"{}","account":"{}","principal":{{"denom":"{}","amount":"{}"}},"interest":{{"denom":"{}","amount":"{}"}},"start_time":"{}","end_time":"{}","term":"{}","rate":"{}"}}}}"#,
                    d.id,
                    d.account,
                    d.principal.denom,
                    d.principal.amount,
                    d.interest.denom,
                    d.interest.amount,
                    format_rfc3339(d.start_time),
                    format_rfc3339(d.end_time),
                    d.term,
                    d.rate
                );
                json.into_bytes()
            }
            Encoding::Protobuf => {
                let coin = |c: &cosmwasm_std::Coin| {
                    let mut b = Vec::new();
                    proto::put_string(&mut b, 1, &c.denom);
                    proto::put_string(&mut b, 2, &c.amount.to_string());
                    b
                };
                let ts = |t: cosmwasm_std::Timestamp| {
                    let mut b = Vec::new();
                    proto::put_uint(&mut b, 1, t.seconds());
                    proto::put_uint(&mut b, 2, t.subsec_nanos());
                    b
                };
                let mut inner = Vec::new();
                proto::put_uint(&mut inner, 1, d.id);
                proto::put_string(&mut inner, 2, &d.account);
                proto::put_message(&mut inner, 3, &coin(&d.principal));
                proto::put_message(&mut inner, 4, &coin(&d.interest));
                proto::put_message(&mut inner, 5, &ts(d.start_time));
                proto::put_message(&mut inner, 6, &ts(d.end_time));
                proto::put_uint(&mut inner, 7, d.term as u64);
                proto::put_string(&mut inner, 8, &d.rate);
                let mut out = Vec::new();
                proto::put_message(&mut out, 1, &inner);
                out
            }
        }
    }

    fn encode_region(&self, r: &RegionInfo) -> Vec<u8> {
        match self.encoding {
            Encoding::ProtoJson => format!(
                r#"{{"region":{{"regionId":"{}","name":"{}","creator":"{}","operator_address":"{}","nft_class_id":"{}","region_treasure_addr":"{}","deposit_interest_addr":"{}"}}}}"#,
                r.region_id, r.name, r.creator, r.operator_address, r.nft_class_id, r.region_treasure_addr, r.deposit_interest_addr
            )
            .into_bytes(),
            Encoding::Protobuf => {
                let mut inner = Vec::new();
                proto::put_string(&mut inner, 1, &r.region_id);
                proto::put_string(&mut inner, 2, &r.name);
                proto::put_string(&mut inner, 3, &r.creator);
                proto::put_string(&mut inner, 4, &r.operator_address);
                proto::put_string(&mut inner, 5, &r.nft_class_id);
                proto::put_string(&mut inner, 6, &r.region_treasure_addr);
                proto::put_string(&mut inner, 8, &r.deposit_interest_addr);
                let mut out = Vec::new();
                proto::put_message(&mut out, 1, &inner);
                out
            }
        }
    }
}

/// Reads a flat request message into (field, bytes). Varints are returned as
/// little-endian bytes so callers can rebuild them.
fn read_fields(data: &[u8]) -> Result<Vec<(u32, Vec<u8>)>, String> {
    let mut out = Vec::new();
    let mut r = Reader::new(data);
    while let Some((f, v)) = r.next_field()? {
        let bytes = match v {
            proto::Value::Bytes(b) => b.to_vec(),
            other => other.as_u64()?.to_le_bytes().to_vec(),
        };
        out.push((f, bytes));
    }
    Ok(out)
}

impl Querier for MockMeQuerier {
    fn raw_query(&self, bin_request: &[u8]) -> QuerierResult {
        let request: QueryRequest<Empty> = match from_json(bin_request) {
            Ok(r) => r,
            Err(e) => {
                return SystemResult::Err(SystemError::InvalidRequest {
                    error: format!("Parsing query request: {e}"),
                    request: Binary::from(bin_request),
                })
            }
        };
        match request {
            QueryRequest::Stargate { path, data } => match self.answer(&path, data.as_slice()) {
                Ok(bytes) => SystemResult::Ok(ContractResult::Ok(Binary::from(bytes))),
                Err(msg) => SystemResult::Ok(ContractResult::Err(msg)),
            },
            other => self.base.handle_query(&other),
        }
    }
}

/// `OwnedDeps` with a [`MockMeQuerier`], for contract unit tests.
pub fn mock_me_deps() -> OwnedDeps<MockStorage, MockApi, MockMeQuerier, Empty> {
    OwnedDeps {
        storage: MockStorage::default(),
        api: MockApi::default(),
        querier: MockMeQuerier::new(),
        custom_query_type: PhantomData,
    }
}
