use cosmwasm_std::{Coin, QuerierWrapper, Timestamp, Uint128};

use crate::mock::{mock_me_deps, Encoding, MockMeQuerier};
use crate::*;

fn both() -> [Encoding; 2] {
    [Encoding::ProtoJson, Encoding::Protobuf]
}

fn querier(enc: Encoding) -> MockMeQuerier {
    let mut q = MockMeQuerier::new();
    q.encoding = enc;
    q.set_me_id("me1advanced", KycLevel::Two)
        .set_me_id("me1realperson", KycLevel::One)
        .set_me_id_info(MeIdInfo {
            did: "did:me:sleepy".into(),
            address: "me1inactive".into(),
            status: DidStatus::Inactive,
            kyc_level: KycLevel::Two,
            sub_account: String::new(),
        });
    q
}

#[test]
fn reads_me_id_at_each_level() {
    for enc in both() {
        let q = querier(enc);
        let w = QuerierWrapper::<cosmwasm_std::Empty>::new(&q);
        let a = me_id(&w, "me1advanced").unwrap();
        assert_eq!(
            (a.kyc_level, a.status, a.is_active()),
            (KycLevel::Two, DidStatus::Active, true),
            "{enc:?}"
        );
        assert_eq!(a.did, "did:me:me1advanced");
        let r = me_id(&w, "me1realperson").unwrap();
        assert_eq!(r.effective_level(), KycLevel::One, "{enc:?}");
    }
}

#[test]
fn missing_me_id_is_level_none_not_an_error() {
    for enc in both() {
        let q = querier(enc);
        let w = QuerierWrapper::<cosmwasm_std::Empty>::new(&q);
        let n = me_id(&w, "me1nobody").unwrap();
        assert!(!n.exists());
        assert_eq!(n.effective_level(), KycLevel::None);
        assert_eq!(n.address, "me1nobody");
    }
}

#[test]
fn inactive_counts_as_none() {
    let q = querier(Encoding::ProtoJson);
    let w = QuerierWrapper::<cosmwasm_std::Empty>::new(&q);
    let i = me_id(&w, "me1inactive").unwrap();
    assert!(i.exists() && !i.is_active());
    assert_eq!(i.effective_level(), KycLevel::None);
    assert!(!i.meets(KycLevel::One));
}

#[test]
fn require_me_id_returns_typed_errors() {
    for enc in both() {
        let q = querier(enc);
        let w = QuerierWrapper::<cosmwasm_std::Empty>::new(&q);
        assert!(require_me_id(&w, "me1advanced", KycLevel::Two).is_ok());
        assert!(require_me_id(&w, "me1realperson", KycLevel::One).is_ok());
        assert_eq!(
            require_me_id(&w, "me1realperson", KycLevel::Two).unwrap_err(),
            MeIdError::LevelTooLow {
                have: KycLevel::One,
                need: KycLevel::Two
            }
        );
        assert_eq!(
            require_me_id(&w, "me1nobody", KycLevel::One).unwrap_err(),
            MeIdError::NotFound {
                address: "me1nobody".into()
            }
        );
        assert_eq!(
            require_me_id(&w, "me1inactive", KycLevel::One).unwrap_err(),
            MeIdError::Inactive {
                address: "me1inactive".into()
            }
        );
    }
}

#[test]
fn upstream_errors_are_never_verified_or_none() {
    let mut q = querier(Encoding::ProtoJson);
    q.fail_with = Some("codespace: sdk, code: 18: invalid request".into());
    let w = QuerierWrapper::<cosmwasm_std::Empty>::new(&q);
    let e = me_id(&w, "me1advanced").unwrap_err();
    assert!(e.to_string().contains("ME ID query failed"));
    assert!(matches!(
        require_me_id(&w, "me1advanced", KycLevel::None).unwrap_err(),
        MeIdError::Std(_)
    ));
}

#[test]
fn not_found_detection() {
    assert!(is_did_not_found("codespace: did, code: 111"));
    assert!(is_did_not_found(
        "Querier contract error: codespace: did, code: 111"
    ));
    assert!(is_did_not_found("rpc error: DID not found"));
    assert!(!is_did_not_found("codespace: did, code: 112"));
    assert!(!is_did_not_found("codespace: wasm, code: 111"));
}

#[test]
fn sub_account_via_main() {
    let mut deps = mock_me_deps();
    let main = deps.api.addr_make("main").to_string();
    let sub = deps.api.addr_make("sub").to_string();
    let other = deps.api.addr_make("other").to_string();
    deps.querier.set_me_id_info(MeIdInfo {
        did: "did:me:main".into(),
        address: main.clone(),
        status: DidStatus::Active,
        kyc_level: KycLevel::One,
        sub_account: sub.clone(),
    });
    let w = QuerierWrapper::<cosmwasm_std::Empty>::new(&deps.querier);
    assert!(require_me_id_via_main(&w, &deps.api, &main, &sub, KycLevel::One).is_ok());
    assert_eq!(
        require_me_id_via_main(&w, &deps.api, &main, &other, KycLevel::One).unwrap_err(),
        MeIdError::NotSubAccount {
            main: main.clone(),
            sender: other
        }
    );
    // The direct query does not resolve sub-accounts on ME Hub.
    assert!(!me_id(&w, &sub).unwrap().exists());
}

#[test]
fn sub_account_as_hex_matches_canonical_bytes() {
    let mut deps = mock_me_deps();
    let main = deps.api.addr_make("main").to_string();
    let sub = deps.api.addr_make("sub");
    let canon = cosmwasm_std::Api::addr_canonicalize(&deps.api, sub.as_str()).unwrap();
    let hex = canon.as_slice().iter().fold(String::new(), |mut s, b| {
        use std::fmt::Write;
        let _ = write!(s, "{b:02x}");
        s
    });
    deps.querier.set_me_id_info(MeIdInfo {
        did: "did:me:main".into(),
        address: main.clone(),
        status: DidStatus::Active,
        kyc_level: KycLevel::Two,
        sub_account: format!("0x{hex}"),
    });
    let w = QuerierWrapper::<cosmwasm_std::Empty>::new(&deps.querier);
    assert!(require_me_id_via_main(&w, &deps.api, &main, sub.as_str(), KycLevel::Two).is_ok());
}

fn deposit(owner: &str, id: u64, umec: u128, ends: u64) -> FixedDeposit {
    FixedDeposit {
        id,
        account: owner.into(),
        principal: Coin::new(umec, "umec"),
        interest: Coin::new(0, "umec"),
        start_time: Timestamp::from_seconds(1_790_000_000),
        end_time: Timestamp::from_seconds(ends),
        term: 30,
        rate: "0.050000000000000000".into(),
    }
}

#[test]
fn bonds() {
    for enc in both() {
        let mut q = querier(enc);
        q.set_fixed_deposit(deposit("me1advanced", 7, 500_000_000, 1_800_000_000));
        let w = QuerierWrapper::<cosmwasm_std::Empty>::new(&q);

        let d = fixed_deposit(&w, "me1advanced", 7).unwrap();
        assert_eq!(
            d,
            deposit("me1advanced", 7, 500_000_000, 1_800_000_000),
            "{enc:?}"
        );

        let until = Timestamp::from_seconds(1_799_000_000);
        assert!(require_bond(&w, "me1advanced", 7, mec_to_umec(5), until).is_ok());
        assert_eq!(
            require_bond(&w, "me1advanced", 7, mec_to_umec(6), until).unwrap_err(),
            MeIdError::BondTooSmall {
                have: Uint128::new(500_000_000),
                need: Uint128::new(600_000_000)
            }
        );
        assert!(matches!(
            require_bond(
                &w,
                "me1advanced",
                7,
                mec_to_umec(1),
                Timestamp::from_seconds(1_900_000_000)
            )
            .unwrap_err(),
            MeIdError::BondUnlocksTooEarly { .. }
        ));
        assert!(matches!(
            require_bond(&w, "me1advanced", 8, mec_to_umec(1), until).unwrap_err(),
            MeIdError::Std(_)
        ));
    }
}

#[test]
fn regions() {
    for enc in both() {
        let mut q = querier(enc);
        q.set_region(RegionInfo {
            region_id: "NGA".into(),
            name: "Nigeria".into(),
            ..Default::default()
        });
        let w = QuerierWrapper::<cosmwasm_std::Empty>::new(&q);
        assert_eq!(region(&w, "NGA").unwrap().name, "Nigeria", "{enc:?}");
        assert!(region(&w, "XXX").is_err());
    }
}

#[test]
fn mec_has_8_decimals() {
    assert_eq!(mec_to_umec(1), Uint128::new(100_000_000));
    assert_eq!(MEC_DECIMALS, 8);
}

#[test]
fn levels_are_ordered() {
    assert!(KycLevel::Two > KycLevel::One && KycLevel::One > KycLevel::None);
    assert_eq!(
        KycLevel::from_proto_name("KYC_LEVEL_TWO"),
        Some(KycLevel::Two)
    );
    assert_eq!(KycLevel::from_proto_name("2"), Some(KycLevel::Two));
    assert_eq!(KycLevel::from_proto_name("bogus"), None);
}

#[test]
fn odd_json_types_are_refused_without_serde_unexpected() {
    // These refusals must not go through de::Unexpected: its Display links float
    // printing, and ME's wasm runtime rejects contracts with float instructions.
    for (field, found) in [
        ("true", "found a bool"),
        ("[1]", "found a list"),
        ("{}", "found an object"),
    ] {
        let json = format!(r#"{{"info":{{"did":"1","address":"me1a","kycLevel":{field}}}}}"#);
        let err = crate::decode::did_response(json.as_bytes(), "me1a").unwrap_err();
        assert!(err.to_string().contains(found), "{field}: {err}");
    }
    let ok = crate::decode::did_response(
        br#"{"info":{"did":"1","address":"me1a","status":"DID_STATUS_ACTIVE","kycLevel":2}}"#,
        "me1a",
    )
    .unwrap();
    assert_eq!(ok.kyc_level, KycLevel::Two);
}
