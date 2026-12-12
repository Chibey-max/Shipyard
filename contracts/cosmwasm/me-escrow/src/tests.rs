use cosmwasm_std::testing::{mock_env, mock_info, MockApi, MockStorage};
use cosmwasm_std::{coin, coins, from_json, BankMsg, CosmosMsg, Empty, OwnedDeps, Timestamp};
use shipyard_me_id::mock::{mock_me_deps, MockMeQuerier};
use shipyard_me_id::{DidStatus, KycLevel, MeIdError, MeIdInfo};

use crate::contract::{execute, instantiate, query, ContractError};
use crate::msg::{
    ConfigResponse, EscrowResponse, EscrowStatus, EscrowsResponse, ExecuteMsg, InstantiateMsg,
    QueryMsg,
};

type Deps = OwnedDeps<MockStorage, MockApi, MockMeQuerier, Empty>;

struct Setup {
    deps: Deps,
    buyer: String,
    seller: String,
    stranger: String,
}

fn setup() -> Setup {
    let mut deps = mock_me_deps();
    let buyer = deps.api.addr_make("buyer").to_string();
    let seller = deps.api.addr_make("seller").to_string();
    let stranger = deps.api.addr_make("stranger").to_string();
    deps.querier.set_me_id(&buyer, KycLevel::One);
    deps.querier.set_me_id(&seller, KycLevel::Two);
    instantiate(
        deps.as_mut(),
        mock_env(),
        mock_info("admin", &[]),
        InstantiateMsg {
            min_level: KycLevel::One,
        },
    )
    .unwrap();
    Setup {
        deps,
        buyer,
        seller,
        stranger,
    }
}

fn deadline() -> Timestamp {
    mock_env().block.time.plus_days(7)
}

fn create(s: &mut Setup, from: &str, amount: u128) -> Result<u64, ContractError> {
    let res = execute(
        s.deps.as_mut(),
        mock_env(),
        mock_info(from, &coins(amount, "umec")),
        ExecuteMsg::Create {
            seller: s.seller.clone(),
            description: "logo design".into(),
            deadline: deadline(),
        },
    )?;
    let id = res
        .attributes
        .iter()
        .find(|a| a.key == "id")
        .unwrap()
        .value
        .parse()
        .unwrap();
    Ok(id)
}

fn escrow(s: &Setup, id: u64) -> crate::msg::Escrow {
    let r: EscrowResponse =
        from_json(query(s.deps.as_ref(), mock_env(), QueryMsg::Escrow { id }).unwrap()).unwrap();
    r.escrow.unwrap()
}

fn sent(msgs: &[cosmwasm_std::SubMsg], to: &str, amount: u128) -> bool {
    msgs.iter().any(|m| {
        m.msg
            == CosmosMsg::Bank(BankMsg::Send {
                to_address: to.to_string(),
                amount: coins(amount, "umec"),
            })
    })
}

#[test]
fn verified_buyer_and_seller_complete_a_deal() {
    let mut s = setup();
    let buyer = s.buyer.clone();
    let seller = s.seller.clone();
    let id = create(&mut s, &buyer, 5_000_000_000).unwrap(); // 50 MEC, 8 decimals
    assert_eq!(id, 0);
    let e = escrow(&s, id);
    assert_eq!(e.status, EscrowStatus::Open);
    assert_eq!(e.amount.u128(), 5_000_000_000);
    assert_eq!(e.buyer, buyer);

    let res = execute(
        s.deps.as_mut(),
        mock_env(),
        mock_info(&buyer, &[]),
        ExecuteMsg::Release { id },
    )
    .unwrap();
    assert!(sent(&res.messages, &seller, 5_000_000_000));
    assert_eq!(escrow(&s, id).status, EscrowStatus::Released);

    // closed deals cannot be paid twice
    let e = execute(
        s.deps.as_mut(),
        mock_env(),
        mock_info(&buyer, &[]),
        ExecuteMsg::Release { id },
    )
    .unwrap_err();
    assert_eq!(e, ContractError::Closed { id });
}

#[test]
fn buyer_without_me_id_cannot_open() {
    let mut s = setup();
    let stranger = s.stranger.clone();
    let e = create(&mut s, &stranger, 100).unwrap_err();
    assert_eq!(
        e,
        ContractError::MeId(MeIdError::NotFound { address: stranger })
    );
}

#[test]
fn seller_without_me_id_cannot_be_chosen() {
    let mut s = setup();
    let buyer = s.buyer.clone();
    let stranger = s.stranger.clone();
    let e = execute(
        s.deps.as_mut(),
        mock_env(),
        mock_info(&buyer, &coins(100, "umec")),
        ExecuteMsg::Create {
            seller: stranger.clone(),
            description: String::new(),
            deadline: deadline(),
        },
    )
    .unwrap_err();
    assert_eq!(
        e,
        ContractError::MeId(MeIdError::NotFound { address: stranger })
    );
}

#[test]
fn level_and_status_are_enforced() {
    let mut s = setup();
    let buyer = s.buyer.clone();
    // raise the bar above the buyer's level
    let mut deps = mock_me_deps();
    deps.querier.set_me_id(&buyer, KycLevel::One);
    deps.querier.set_me_id(&s.seller, KycLevel::Two);
    instantiate(
        deps.as_mut(),
        mock_env(),
        mock_info("admin", &[]),
        InstantiateMsg {
            min_level: KycLevel::Two,
        },
    )
    .unwrap();
    s.deps = deps;
    let e = create(&mut s, &buyer, 100).unwrap_err();
    assert_eq!(
        e,
        ContractError::MeId(MeIdError::LevelTooLow {
            have: KycLevel::One,
            need: KycLevel::Two
        })
    );

    // an inactive ME ID never counts
    let mut s = setup();
    let buyer = s.buyer.clone();
    s.deps.querier.set_me_id_info(MeIdInfo {
        did: "did:me:buyer".into(),
        address: buyer.clone(),
        status: DidStatus::Inactive,
        kyc_level: KycLevel::Two,
        sub_account: String::new(),
    });
    let e = create(&mut s, &buyer, 100).unwrap_err();
    assert_eq!(
        e,
        ContractError::MeId(MeIdError::Inactive { address: buyer })
    );
}

#[test]
fn seller_must_still_be_verified_at_release() {
    let mut s = setup();
    let buyer = s.buyer.clone();
    let seller = s.seller.clone();
    let id = create(&mut s, &buyer, 100).unwrap();
    s.deps.querier.set_me_id_info(MeIdInfo {
        did: "did:me:seller".into(),
        address: seller.clone(),
        status: DidStatus::Inactive,
        kyc_level: KycLevel::Two,
        sub_account: String::new(),
    });
    let e = execute(
        s.deps.as_mut(),
        mock_env(),
        mock_info(&buyer, &[]),
        ExecuteMsg::Release { id },
    )
    .unwrap_err();
    assert_eq!(
        e,
        ContractError::MeId(MeIdError::Inactive { address: seller })
    );
    // the buyer's money is not stuck: the deal is still open
    assert_eq!(escrow(&s, id).status, EscrowStatus::Open);
}

#[test]
fn node_errors_are_errors_not_verified() {
    let mut s = setup();
    let buyer = s.buyer.clone();
    s.deps.querier.fail_with = Some("rpc error: connection refused".into());
    let e = create(&mut s, &buyer, 100).unwrap_err();
    assert!(matches!(e, ContractError::MeId(MeIdError::Std(_))));
}

#[test]
fn only_the_buyer_releases() {
    let mut s = setup();
    let buyer = s.buyer.clone();
    let seller = s.seller.clone();
    let id = create(&mut s, &buyer, 100).unwrap();
    for who in [seller, s.stranger.clone()] {
        let e = execute(
            s.deps.as_mut(),
            mock_env(),
            mock_info(&who, &[]),
            ExecuteMsg::Release { id },
        )
        .unwrap_err();
        assert_eq!(e, ContractError::NotBuyer { id });
    }
}

#[test]
fn refund_rules() {
    let mut s = setup();
    let buyer = s.buyer.clone();
    let seller = s.seller.clone();

    // seller may refund at any time
    let id = create(&mut s, &buyer, 300).unwrap();
    let res = execute(
        s.deps.as_mut(),
        mock_env(),
        mock_info(&seller, &[]),
        ExecuteMsg::Refund { id },
    )
    .unwrap();
    assert!(sent(&res.messages, &buyer, 300));
    assert_eq!(escrow(&s, id).status, EscrowStatus::Refunded);

    // buyer only after the deadline; strangers never
    let id = create(&mut s, &buyer, 400).unwrap();
    for who in [buyer.clone(), s.stranger.clone()] {
        let e = execute(
            s.deps.as_mut(),
            mock_env(),
            mock_info(&who, &[]),
            ExecuteMsg::Refund { id },
        )
        .unwrap_err();
        assert_eq!(
            e,
            ContractError::RefundNotAllowed {
                id,
                deadline: deadline()
            }
        );
    }
    let mut late = mock_env();
    late.block.time = deadline();
    let res = execute(
        s.deps.as_mut(),
        late,
        mock_info(&buyer, &[]),
        ExecuteMsg::Refund { id },
    )
    .unwrap();
    assert!(sent(&res.messages, &buyer, 400));

    let e = execute(
        s.deps.as_mut(),
        mock_env(),
        mock_info(&seller, &[]),
        ExecuteMsg::Refund { id },
    )
    .unwrap_err();
    assert_eq!(e, ContractError::Closed { id });
}

#[test]
fn bad_inputs_are_rejected() {
    let mut s = setup();
    let buyer = s.buyer.clone();
    let seller = s.seller.clone();
    let msg = |seller: &str, description: String, deadline: Timestamp| ExecuteMsg::Create {
        seller: seller.to_string(),
        description,
        deadline,
    };
    let run = |s: &mut Setup, funds: Vec<cosmwasm_std::Coin>, m: ExecuteMsg| {
        execute(s.deps.as_mut(), mock_env(), mock_info(&buyer, &funds), m).unwrap_err()
    };

    assert_eq!(
        run(&mut s, vec![], msg(&seller, String::new(), deadline())),
        ContractError::BadFunds {}
    );
    assert_eq!(
        run(
            &mut s,
            vec![coin(1, "uatom")],
            msg(&seller, String::new(), deadline())
        ),
        ContractError::BadFunds {}
    );
    assert_eq!(
        run(
            &mut s,
            vec![coin(1, "umec"), coin(1, "uatom")],
            msg(&seller, String::new(), deadline())
        ),
        ContractError::BadFunds {}
    );
    assert_eq!(
        run(
            &mut s,
            coins(0, "umec"),
            msg(&seller, String::new(), deadline())
        ),
        ContractError::BadFunds {}
    );
    assert_eq!(
        run(
            &mut s,
            coins(1, "umec"),
            msg(&buyer, String::new(), deadline())
        ),
        ContractError::SelfDeal {}
    );
    assert_eq!(
        run(
            &mut s,
            coins(1, "umec"),
            msg(&seller, String::new(), mock_env().block.time)
        ),
        ContractError::DeadlineInPast {}
    );
    assert_eq!(
        run(
            &mut s,
            coins(1, "umec"),
            msg(&seller, "x".repeat(281), deadline())
        ),
        ContractError::DescriptionTooLong {}
    );
    // mixed case is never a valid address
    assert!(matches!(
        run(
            &mut s,
            coins(1, "umec"),
            msg("Not-An-Address", String::new(), deadline())
        ),
        ContractError::Std(_)
    ));
    let e = execute(
        s.deps.as_mut(),
        mock_env(),
        mock_info(&buyer, &[]),
        ExecuteMsg::Release { id: 9 },
    )
    .unwrap_err();
    assert_eq!(e, ContractError::NotFound { id: 9 });
}

#[test]
fn queries_list_and_filter() {
    let mut s = setup();
    let buyer = s.buyer.clone();
    let other = s.deps.api.addr_make("other").to_string();
    s.deps.querier.set_me_id(&other, KycLevel::One);
    create(&mut s, &buyer, 1).unwrap();
    create(&mut s, &other, 2).unwrap();
    create(&mut s, &buyer, 3).unwrap();

    let c: ConfigResponse =
        from_json(query(s.deps.as_ref(), mock_env(), QueryMsg::Config {}).unwrap()).unwrap();
    assert_eq!(c.escrow_count, 3);
    assert_eq!(c.min_level, KycLevel::One);

    let list = |s: &Setup, party: Option<String>, start_after: Option<u64>, limit: Option<u32>| {
        let r: EscrowsResponse = from_json(
            query(
                s.deps.as_ref(),
                mock_env(),
                QueryMsg::Escrows {
                    party,
                    start_after,
                    limit,
                },
            )
            .unwrap(),
        )
        .unwrap();
        r.escrows.iter().map(|e| e.id).collect::<Vec<_>>()
    };
    assert_eq!(list(&s, None, None, None), vec![0, 1, 2]);
    assert_eq!(list(&s, Some(buyer), None, None), vec![0, 2]);
    assert_eq!(list(&s, Some(other), None, None), vec![1]);
    assert_eq!(list(&s, Some(s.seller.clone()), Some(0), Some(1)), vec![1]);

    let r: EscrowResponse =
        from_json(query(s.deps.as_ref(), mock_env(), QueryMsg::Escrow { id: 42 }).unwrap())
            .unwrap();
    assert!(r.escrow.is_none());
}
