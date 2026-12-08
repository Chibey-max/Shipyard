use cosmwasm_std::testing::{mock_env, mock_info};
use cosmwasm_std::testing::{MockApi, MockStorage};
use cosmwasm_std::{coin, from_json, Timestamp, Uint128};
use cosmwasm_std::{Empty, OwnedDeps};
use shipyard_me_id::mock::{mock_me_deps, MockMeQuerier};
use shipyard_me_id::{DidStatus, FixedDeposit, KycLevel, MeIdInfo, RegionInfo};

use crate::contract::{execute, instantiate, query, ContractError};
use crate::msg::{CheckResponse, ConfigResponse, ExecuteMsg, InstantiateMsg, QueryMsg};

const ALICE: &str = "me1alice";
const BOB: &str = "me1bob";
const SUB: &str = "me1alicesub";

type Deps = OwnedDeps<MockStorage, MockApi, MockMeQuerier, Empty>;

fn setup() -> Deps {
    let mut deps = mock_me_deps();
    deps.querier.set_me_id(ALICE, KycLevel::Two);
    instantiate(
        deps.as_mut(),
        mock_env(),
        mock_info("creator", &[]),
        InstantiateMsg {
            min_level: KycLevel::One,
        },
    )
    .unwrap();
    deps
}

fn ask<T: serde::de::DeserializeOwned>(deps: &Deps, msg: QueryMsg) -> T {
    from_json(query(deps.as_ref(), mock_env(), msg).unwrap()).unwrap()
}

#[test]
fn verify_counts_people_with_an_me_id() {
    let mut deps = setup();
    let res = execute(
        deps.as_mut(),
        mock_env(),
        mock_info(ALICE, &[]),
        ExecuteMsg::Verify {},
    )
    .unwrap();
    assert!(res
        .attributes
        .iter()
        .any(|a| a.key == "level" && a.value == "2"));
    let err = execute(
        deps.as_mut(),
        mock_env(),
        mock_info(BOB, &[]),
        ExecuteMsg::Verify {},
    )
    .unwrap_err();
    assert_eq!(err.to_string(), "me1bob has no ME ID");
    assert!(matches!(err, ContractError::MeId(_)));
    let cfg: ConfigResponse = ask(&deps, QueryMsg::Config {});
    assert_eq!(cfg.verified_count, 1);
}

#[test]
fn me_id_query_returns_the_record_or_an_empty_did() {
    let deps = setup();
    let alice: MeIdInfo = ask(
        &deps,
        QueryMsg::MeId {
            address: ALICE.into(),
        },
    );
    assert!(alice.is_active());
    assert_eq!(alice.kyc_level, KycLevel::Two);
    let bob: MeIdInfo = ask(
        &deps,
        QueryMsg::MeId {
            address: BOB.into(),
        },
    );
    assert!(!bob.exists());
}

#[test]
fn require_me_id_query_gives_each_typed_reason() {
    let mut deps = setup();
    deps.querier.set_me_id_info(MeIdInfo {
        did: "did:me:carol".into(),
        address: "me1carol".into(),
        status: DidStatus::Inactive,
        kyc_level: KycLevel::Two,
        sub_account: String::new(),
    });
    let check = |deps: &Deps, a: &str, l: KycLevel| -> CheckResponse {
        ask(
            deps,
            QueryMsg::RequireMeId {
                address: a.into(),
                min_level: l,
            },
        )
    };
    assert!(check(&deps, ALICE, KycLevel::Two).ok);
    assert_eq!(
        check(&deps, BOB, KycLevel::One).reason,
        "me1bob has no ME ID"
    );
    assert_eq!(
        check(&deps, "me1carol", KycLevel::One).reason,
        "the ME ID of me1carol is inactive"
    );
    assert_eq!(
        check(&deps, ALICE, KycLevel::Three).reason,
        "ME ID level too low: has Two, needs Three"
    );
}

#[test]
fn a_chain_error_is_a_query_error_not_a_failed_check() {
    let mut deps = setup();
    deps.querier.fail_with = Some("node unavailable".into());
    let err = query(
        deps.as_ref(),
        mock_env(),
        QueryMsg::RequireMeId {
            address: ALICE.into(),
            min_level: KycLevel::One,
        },
    )
    .unwrap_err();
    assert!(err.to_string().contains("node unavailable"));
}

#[test]
fn sub_accounts_pass_through_their_main_address() {
    let mut deps = setup();
    deps.querier.set_me_id_info(MeIdInfo {
        did: "did:me:alice".into(),
        address: ALICE.into(),
        status: DidStatus::Active,
        kyc_level: KycLevel::One,
        sub_account: SUB.into(),
    });
    let ok: CheckResponse = ask(
        &deps,
        QueryMsg::RequireMeIdViaMain {
            main: ALICE.into(),
            sender: SUB.into(),
            min_level: KycLevel::One,
        },
    );
    assert!(ok.ok);
    let no: CheckResponse = ask(
        &deps,
        QueryMsg::RequireMeIdViaMain {
            main: ALICE.into(),
            sender: BOB.into(),
            min_level: KycLevel::One,
        },
    );
    assert!(!no.ok);
    execute(
        deps.as_mut(),
        mock_env(),
        mock_info(SUB, &[]),
        ExecuteMsg::VerifyAsSubAccount { main: ALICE.into() },
    )
    .unwrap();
}

#[test]
fn deposits_bonds_and_regions() {
    let mut deps = setup();
    deps.querier.set_fixed_deposit(FixedDeposit {
        id: 7,
        account: ALICE.into(),
        principal: coin(500_000_000, "umec"),
        interest: coin(0, "umec"),
        start_time: Timestamp::from_seconds(1_000),
        end_time: Timestamp::from_seconds(9_000),
        term: 1,
        rate: "0.3".into(),
    });
    deps.querier.set_region(RegionInfo {
        region_id: "chn".into(),
        name: "CHN".into(),
        ..Default::default()
    });

    let d: FixedDeposit = ask(
        &deps,
        QueryMsg::FixedDeposit {
            address: ALICE.into(),
            id: 7,
        },
    );
    assert_eq!(d.principal.amount, Uint128::new(500_000_000));
    let bond = |min: u128, until: u64| -> CheckResponse {
        ask(
            &deps,
            QueryMsg::RequireBond {
                address: ALICE.into(),
                id: 7,
                min_umec: Uint128::new(min),
                until: Timestamp::from_seconds(until),
            },
        )
    };
    assert!(bond(100_000_000, 8_000).ok);
    assert!(bond(600_000_000, 8_000)
        .reason
        .starts_with("bond too small"));
    assert!(bond(100_000_000, 10_000)
        .reason
        .starts_with("bond unlocks at"));
    let r: RegionInfo = ask(
        &deps,
        QueryMsg::Region {
            region_id: "chn".into(),
        },
    );
    assert_eq!(r.name, "CHN");
}
