use cosmwasm_std::testing::{mock_env, mock_info, MockApi, MockStorage};
use cosmwasm_std::{
    coin, coins, from_json, BankMsg, Coin, CosmosMsg, Empty, Env, OwnedDeps, Response, Timestamp,
    Uint128,
};
use shipyard_me_id::mock::{mock_me_deps, MockMeQuerier};
use shipyard_me_id::{FixedDeposit, KycLevel, MeIdError, MeIdInfo};

use crate::contract::{execute, instantiate, query, ContractError};
use crate::msg::{
    CircleResponse, CircleStatus, ConfigResponse, ExecuteMsg, InstantiateMsg, MemberResponse,
    QueryMsg,
};

type Deps = OwnedDeps<MockStorage, MockApi, MockMeQuerier, Empty>;

const CONTRIBUTION: u128 = 10_000_000_000; // 100 MEC
const BOND: u128 = 50_000_000_000; // 500 MEC
const ROUND: u64 = 7 * 86_400;

fn deposit(owner: &str, id: u64, umec: u128, ends: Timestamp) -> FixedDeposit {
    FixedDeposit {
        id,
        account: owner.into(),
        principal: Coin::new(umec, "umec"),
        interest: Coin::new(0, "umec"),
        start_time: mock_env().block.time,
        end_time: ends,
        term: 180,
        rate: "0.050000000000000000".into(),
    }
}

fn far() -> Timestamp {
    mock_env().block.time.plus_days(365)
}

struct Setup {
    deps: Deps,
    people: Vec<String>,
}

/// A 3-seat circle and three verified people, each with a 500 MEC bond (deposit id 1).
fn setup() -> Setup {
    let mut deps = mock_me_deps();
    let people: Vec<String> = ["ada", "ben", "cy"]
        .iter()
        .map(|n| deps.api.addr_make(n).to_string())
        .collect();
    for p in &people {
        deps.querier.set_me_id(p, KycLevel::One);
        deps.querier.set_fixed_deposit(deposit(p, 1, BOND, far()));
    }
    instantiate(
        deps.as_mut(),
        mock_env(),
        mock_info("creator", &[]),
        InstantiateMsg {
            min_level: KycLevel::One,
            contribution: Uint128::new(CONTRIBUTION),
            max_members: 3,
            round_seconds: ROUND,
            bond_min: Uint128::new(BOND),
        },
    )
    .unwrap();
    Setup { deps, people }
}

fn run(
    s: &mut Setup,
    env: Env,
    who: &str,
    funds: &[Coin],
    msg: ExecuteMsg,
) -> Result<Response, ContractError> {
    execute(s.deps.as_mut(), env, mock_info(who, funds), msg)
}

fn join_all(s: &mut Setup) {
    for p in s.people.clone() {
        run(s, mock_env(), &p, &[], ExecuteMsg::Join { deposit_id: 1 }).unwrap();
    }
}

fn pay(s: &mut Setup, env: Env, who: &str) -> Result<Response, ContractError> {
    run(
        s,
        env,
        who,
        &coins(CONTRIBUTION, "umec"),
        ExecuteMsg::Contribute {},
    )
}

fn circle(s: &Setup) -> CircleResponse {
    from_json(query(s.deps.as_ref(), mock_env(), QueryMsg::Circle {}).unwrap()).unwrap()
}

fn sends(res: &Response) -> Vec<(String, u128)> {
    res.messages
        .iter()
        .filter_map(|m| match &m.msg {
            CosmosMsg::Bank(BankMsg::Send { to_address, amount }) => {
                Some((to_address.clone(), amount[0].amount.u128()))
            }
            _ => None,
        })
        .collect()
}

fn at(seconds_from_start: u64) -> Env {
    let mut e = mock_env();
    e.block.time = e.block.time.plus_seconds(seconds_from_start);
    e
}

#[test]
fn full_circle_pays_each_member_once() {
    let mut s = setup();
    join_all(&mut s);
    let c = circle(&s);
    assert_eq!(c.status, CircleStatus::Running);
    assert_eq!(c.recipient.as_deref(), Some(s.people[0].as_str()));
    assert_eq!(
        c.round_deadline,
        Some(mock_env().block.time.plus_seconds(ROUND))
    );

    for round in 0..3 {
        let p = s.people.clone();
        pay(&mut s, mock_env(), &p[0]).unwrap();
        pay(&mut s, mock_env(), &p[1]).unwrap();
        let res = pay(&mut s, mock_env(), &p[2]).unwrap();
        assert_eq!(sends(&res), vec![(p[round].clone(), 3 * CONTRIBUTION)]);
    }
    let c = circle(&s);
    assert_eq!(c.status, CircleStatus::Finished);
    assert!(c.recipient.is_none());
    for m in &c.members {
        assert_eq!(m.received.u128(), 3 * CONTRIBUTION);
        assert!(!m.defaulted);
    }
}

#[test]
fn joining_needs_an_active_me_id() {
    let mut s = setup();
    let stranger = s.deps.api.addr_make("stranger").to_string();
    s.deps
        .querier
        .set_fixed_deposit(deposit(&stranger, 1, BOND, far()));
    let e = run(
        &mut s,
        mock_env(),
        &stranger,
        &[],
        ExecuteMsg::Join { deposit_id: 1 },
    )
    .unwrap_err();
    assert_eq!(
        e,
        ContractError::MeId(MeIdError::NotFound { address: stranger })
    );
}

#[test]
fn one_seat_per_me_id() {
    let mut s = setup();
    let ada = s.people[0].clone();
    let ada2 = s.deps.api.addr_make("ada_second_wallet").to_string();
    // same DID on a second wallet
    s.deps.querier.set_me_id_info(MeIdInfo {
        did: format!("did:me:{ada}"),
        address: ada2.clone(),
        status: shipyard_me_id::DidStatus::Active,
        kyc_level: KycLevel::One,
        sub_account: String::new(),
    });
    s.deps
        .querier
        .set_fixed_deposit(deposit(&ada2, 1, BOND, far()));
    run(
        &mut s,
        mock_env(),
        &ada,
        &[],
        ExecuteMsg::Join { deposit_id: 1 },
    )
    .unwrap();
    let e = run(
        &mut s,
        mock_env(),
        &ada2,
        &[],
        ExecuteMsg::Join { deposit_id: 1 },
    )
    .unwrap_err();
    assert_eq!(
        e,
        ContractError::SeatTaken {
            holder: ada.clone()
        }
    );
    let e = run(
        &mut s,
        mock_env(),
        &ada,
        &[],
        ExecuteMsg::Join { deposit_id: 1 },
    )
    .unwrap_err();
    assert_eq!(e, ContractError::AlreadyMember { address: ada });
}

#[test]
fn bond_is_checked_by_deposit_id() {
    let mut s = setup();
    let ada = s.people[0].clone();
    let ben = s.people[1].clone();
    let cy = s.people[2].clone();

    // too small
    s.deps
        .querier
        .set_fixed_deposit(deposit(&ada, 2, BOND - 1, far()));
    let e = run(
        &mut s,
        mock_env(),
        &ada,
        &[],
        ExecuteMsg::Join { deposit_id: 2 },
    )
    .unwrap_err();
    assert_eq!(
        e,
        ContractError::MeId(MeIdError::BondTooSmall {
            have: Uint128::new(BOND - 1),
            need: Uint128::new(BOND)
        })
    );

    // unlocks before the circle could end (3 rounds from now)
    let early = mock_env().block.time.plus_seconds(3 * ROUND - 1);
    s.deps
        .querier
        .set_fixed_deposit(deposit(&ben, 2, BOND, early));
    let e = run(
        &mut s,
        mock_env(),
        &ben,
        &[],
        ExecuteMsg::Join { deposit_id: 2 },
    )
    .unwrap_err();
    assert!(matches!(
        e,
        ContractError::MeId(MeIdError::BondUnlocksTooEarly { .. })
    ));

    // someone else's deposit id is not found under the sender
    let e = run(
        &mut s,
        mock_env(),
        &cy,
        &[],
        ExecuteMsg::Join { deposit_id: 99 },
    )
    .unwrap_err();
    assert!(matches!(e, ContractError::MeId(MeIdError::Std(_))));
}

#[test]
fn bond_is_rechecked_when_paying() {
    let mut s = setup();
    join_all(&mut s);
    let ada = s.people[0].clone();
    // the deposit was withdrawn early and the chain no longer has it
    s.deps.querier.set_fixed_deposit(deposit(&ada, 1, 0, far()));
    let e = pay(&mut s, mock_env(), &ada).unwrap_err();
    assert!(matches!(
        e,
        ContractError::MeId(MeIdError::BondTooSmall { .. })
    ));
}

#[test]
fn leave_before_start_frees_the_seat() {
    let mut s = setup();
    let ada = s.people[0].clone();
    run(
        &mut s,
        mock_env(),
        &ada,
        &[],
        ExecuteMsg::Join { deposit_id: 1 },
    )
    .unwrap();
    run(&mut s, mock_env(), &ada, &[], ExecuteMsg::Leave {}).unwrap();
    assert!(circle(&s).members.is_empty());
    run(
        &mut s,
        mock_env(),
        &ada,
        &[],
        ExecuteMsg::Join { deposit_id: 1 },
    )
    .unwrap();

    let ben = s.people[1].clone();
    let e = run(&mut s, mock_env(), &ben, &[], ExecuteMsg::Leave {}).unwrap_err();
    assert_eq!(e, ContractError::NotMember { address: ben });

    join_all_rest(&mut s);
    let e = run(&mut s, mock_env(), &ada, &[], ExecuteMsg::Leave {}).unwrap_err();
    assert_eq!(
        e,
        ContractError::WrongStatus {
            status: CircleStatus::Running
        }
    );
}

fn join_all_rest(s: &mut Setup) {
    for p in s.people.clone().into_iter().skip(1) {
        run(s, mock_env(), &p, &[], ExecuteMsg::Join { deposit_id: 1 }).unwrap();
    }
}

#[test]
fn contribution_rules() {
    let mut s = setup();
    let ada = s.people[0].clone();
    let e = pay(&mut s, mock_env(), &ada).unwrap_err();
    assert_eq!(
        e,
        ContractError::WrongStatus {
            status: CircleStatus::Filling
        }
    );

    join_all(&mut s);
    for funds in [
        vec![],
        coins(CONTRIBUTION - 1, "umec"),
        vec![coin(CONTRIBUTION, "uatom")],
    ] {
        let e = run(&mut s, mock_env(), &ada, &funds, ExecuteMsg::Contribute {}).unwrap_err();
        assert_eq!(
            e,
            ContractError::WrongContribution {
                expected: Uint128::new(CONTRIBUTION)
            }
        );
    }
    pay(&mut s, mock_env(), &ada).unwrap();
    let e = pay(&mut s, mock_env(), &ada).unwrap_err();
    assert_eq!(e, ContractError::AlreadyPaid { round: 0 });

    let stranger = s.deps.api.addr_make("stranger").to_string();
    let e = pay(&mut s, mock_env(), &stranger).unwrap_err();
    assert_eq!(e, ContractError::NotMember { address: stranger });

    let m: MemberResponse = from_json(
        query(
            s.deps.as_ref(),
            mock_env(),
            QueryMsg::Member { address: ada },
        )
        .unwrap(),
    )
    .unwrap();
    assert!(m.paid_this_round);
    assert!(m.member.is_some());
}

#[test]
fn missed_payment_defaults_the_member() {
    let mut s = setup();
    join_all(&mut s);
    let p = s.people.clone();

    // round 0 (ada receives): ben and ada pay, cy does not
    pay(&mut s, mock_env(), &p[0]).unwrap();
    pay(&mut s, mock_env(), &p[1]).unwrap();
    let e = run(
        &mut s,
        at(ROUND - 1),
        "anyone",
        &[],
        ExecuteMsg::CloseRound {},
    )
    .unwrap_err();
    assert!(matches!(e, ContractError::RoundStillOpen { round: 0, .. }));
    let res = run(&mut s, at(ROUND), "anyone", &[], ExecuteMsg::CloseRound {}).unwrap();
    assert_eq!(sends(&res), vec![(p[0].clone(), 2 * CONTRIBUTION)]);
    let c = circle(&s);
    assert!(c.members[2].defaulted);
    assert_eq!(c.round, 1);
    assert_eq!(
        c.round_deadline,
        Some(at(ROUND).block.time.plus_seconds(ROUND))
    );

    // cy is out
    let e = pay(&mut s, at(ROUND), &p[2]).unwrap_err();
    assert_eq!(
        e,
        ContractError::Defaulted {
            address: p[2].clone()
        }
    );

    // round 1 (ben receives): the two active members settle it; cy's turn is skipped
    pay(&mut s, at(ROUND), &p[0]).unwrap();
    let res = pay(&mut s, at(ROUND), &p[1]).unwrap();
    assert_eq!(sends(&res), vec![(p[1].clone(), 2 * CONTRIBUTION)]);
    assert_eq!(circle(&s).status, CircleStatus::Finished);
}

#[test]
fn defaulted_recipient_round_is_refunded() {
    let mut s = setup();
    join_all(&mut s);
    let p = s.people.clone();
    // round 0: ada (the recipient) does not pay her own round
    pay(&mut s, mock_env(), &p[1]).unwrap();
    pay(&mut s, mock_env(), &p[2]).unwrap();
    let res = run(&mut s, at(ROUND), "anyone", &[], ExecuteMsg::CloseRound {}).unwrap();
    assert_eq!(
        sends(&res),
        vec![(p[1].clone(), CONTRIBUTION), (p[2].clone(), CONTRIBUTION)]
    );
    let c = circle(&s);
    assert!(c.members[0].defaulted);
    assert_eq!(c.members[0].received.u128(), 0);
    assert_eq!(c.recipient.as_deref(), Some(p[1].as_str()));
}

#[test]
fn empty_round_closes_and_finishes() {
    let mut s = setup();
    join_all(&mut s);
    let res = run(&mut s, at(ROUND), "anyone", &[], ExecuteMsg::CloseRound {}).unwrap();
    assert!(sends(&res).is_empty());
    let c = circle(&s);
    assert_eq!(c.status, CircleStatus::Finished);
    assert!(c.members.iter().all(|m| m.defaulted));
    let e = run(
        &mut s,
        at(2 * ROUND),
        "anyone",
        &[],
        ExecuteMsg::CloseRound {},
    )
    .unwrap_err();
    assert_eq!(
        e,
        ContractError::WrongStatus {
            status: CircleStatus::Finished
        }
    );
}

#[test]
fn settings_are_validated() {
    let mut deps = mock_me_deps();
    let base = InstantiateMsg {
        min_level: KycLevel::One,
        contribution: Uint128::new(1),
        max_members: 3,
        round_seconds: 60,
        bond_min: Uint128::zero(),
    };
    let bad = [
        InstantiateMsg {
            contribution: Uint128::zero(),
            ..base.clone()
        },
        InstantiateMsg {
            max_members: 1,
            ..base.clone()
        },
        InstantiateMsg {
            max_members: 51,
            ..base.clone()
        },
        InstantiateMsg {
            round_seconds: 59,
            ..base.clone()
        },
    ];
    for msg in bad {
        let e = instantiate(deps.as_mut(), mock_env(), mock_info("c", &[]), msg).unwrap_err();
        assert!(matches!(e, ContractError::InvalidConfig { .. }));
    }
    instantiate(deps.as_mut(), mock_env(), mock_info("c", &[]), base).unwrap();
    let c: ConfigResponse =
        from_json(query(deps.as_ref(), mock_env(), QueryMsg::Config {}).unwrap()).unwrap();
    assert_eq!(c.max_members, 3);
    assert_eq!(c.round_seconds, 60);
}
