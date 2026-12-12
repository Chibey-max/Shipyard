#[cfg(not(feature = "library"))]
use cosmwasm_std::entry_point;
use cosmwasm_std::{
    coins, to_json_binary, BankMsg, Binary, Deps, DepsMut, Env, MessageInfo, Response, StdError,
    StdResult, Storage, Timestamp, Uint128,
};
use shipyard_me_id::{require_bond, require_me_id, MeIdError, MEC_DENOM};
use thiserror::Error;

use crate::msg::{
    CircleResponse, CircleStatus, ConfigResponse, ExecuteMsg, InstantiateMsg, Member,
    MemberResponse, QueryMsg,
};
use crate::state::{Circle, Config, CIRCLE, CONFIG, MEMBERS, PAID, SEATS};

pub const MAX_MEMBERS: u32 = 50;
pub const MIN_ROUND_SECONDS: u64 = 60;

#[derive(Error, Debug, PartialEq)]
pub enum ContractError {
    #[error("{0}")]
    Std(#[from] StdError),
    #[error("{0}")]
    MeId(#[from] MeIdError),
    #[error("invalid circle settings: {reason}")]
    InvalidConfig { reason: String },
    #[error("the circle is {status:?}")]
    WrongStatus { status: CircleStatus },
    #[error("{address} is already a member")]
    AlreadyMember { address: String },
    #[error("this ME ID already holds a seat (held by {holder})")]
    SeatTaken { holder: String },
    #[error("{address} is not a member")]
    NotMember { address: String },
    #[error("{address} defaulted and is out of the circle")]
    Defaulted { address: String },
    #[error("already paid in round {round}")]
    AlreadyPaid { round: u32 },
    #[error("send exactly {expected} umec")]
    WrongContribution { expected: Uint128 },
    #[error("round {round} can be closed after {deadline}")]
    RoundStillOpen { round: u32, deadline: Timestamp },
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn instantiate(
    deps: DepsMut,
    env: Env,
    _info: MessageInfo,
    msg: InstantiateMsg,
) -> Result<Response, ContractError> {
    let invalid = |reason: &str| {
        Err(ContractError::InvalidConfig {
            reason: reason.to_string(),
        })
    };
    if msg.contribution.is_zero() {
        return invalid("contribution must be more than 0");
    }
    if !(2..=MAX_MEMBERS).contains(&msg.max_members) {
        return invalid("max_members must be 2 to 50");
    }
    if msg.round_seconds < MIN_ROUND_SECONDS {
        return invalid("round_seconds must be at least 60");
    }
    CONFIG.save(
        deps.storage,
        &Config {
            min_level: msg.min_level,
            contribution: msg.contribution,
            max_members: msg.max_members,
            round_seconds: msg.round_seconds,
            bond_min: msg.bond_min,
        },
    )?;
    CIRCLE.save(
        deps.storage,
        &Circle {
            status: CircleStatus::Filling,
            round: 0,
            round_started: env.block.time,
            collected: Uint128::zero(),
            paid_count: 0,
        },
    )?;
    MEMBERS.save(deps.storage, &vec![])?;
    Ok(Response::new()
        .add_attribute("action", "instantiate")
        .add_attribute("max_members", msg.max_members.to_string())
        .add_attribute("contribution", msg.contribution.to_string()))
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn execute(
    deps: DepsMut,
    env: Env,
    info: MessageInfo,
    msg: ExecuteMsg,
) -> Result<Response, ContractError> {
    match msg {
        ExecuteMsg::Join { deposit_id } => join(deps, env, info, deposit_id),
        ExecuteMsg::Leave {} => leave(deps, info),
        ExecuteMsg::Contribute {} => contribute(deps, env, info),
        ExecuteMsg::CloseRound {} => close_round(deps, env),
    }
}

fn join(
    deps: DepsMut,
    env: Env,
    info: MessageInfo,
    deposit_id: u64,
) -> Result<Response, ContractError> {
    let cfg = CONFIG.load(deps.storage)?;
    let mut circle = CIRCLE.load(deps.storage)?;
    expect_status(&circle, CircleStatus::Filling)?;
    let sender = info.sender.to_string();
    let mut members = MEMBERS.load(deps.storage)?;
    if members.iter().any(|m| m.address == sender) {
        return Err(ContractError::AlreadyMember { address: sender });
    }

    let me = require_me_id(&deps.querier, &sender, cfg.min_level)?;
    if let Some(holder) = SEATS.may_load(deps.storage, &me.did)? {
        return Err(ContractError::SeatTaken { holder });
    }
    // The bond must stay locked for the longest the circle can run from now.
    let until = env
        .block
        .time
        .plus_seconds(cfg.round_seconds * cfg.max_members as u64);
    require_bond(&deps.querier, &sender, deposit_id, cfg.bond_min, until)?;

    SEATS.save(deps.storage, &me.did, &sender)?;
    members.push(Member {
        address: sender.clone(),
        did: me.did,
        deposit_id,
        defaulted: false,
        received: Uint128::zero(),
    });
    let mut res = Response::new()
        .add_attribute("action", "join")
        .add_attribute("member", sender)
        .add_attribute("seat", members.len().to_string());
    if members.len() as u32 == cfg.max_members {
        circle.status = CircleStatus::Running;
        circle.round_started = env.block.time;
        CIRCLE.save(deps.storage, &circle)?;
        res = res.add_attribute("started", "true");
    }
    MEMBERS.save(deps.storage, &members)?;
    Ok(res)
}

fn leave(deps: DepsMut, info: MessageInfo) -> Result<Response, ContractError> {
    let circle = CIRCLE.load(deps.storage)?;
    expect_status(&circle, CircleStatus::Filling)?;
    let sender = info.sender.to_string();
    let mut members = MEMBERS.load(deps.storage)?;
    let pos = members
        .iter()
        .position(|m| m.address == sender)
        .ok_or_else(|| ContractError::NotMember {
            address: sender.clone(),
        })?;
    let m = members.remove(pos);
    SEATS.remove(deps.storage, &m.did);
    MEMBERS.save(deps.storage, &members)?;
    Ok(Response::new()
        .add_attribute("action", "leave")
        .add_attribute("member", sender))
}

fn contribute(deps: DepsMut, env: Env, info: MessageInfo) -> Result<Response, ContractError> {
    let cfg = CONFIG.load(deps.storage)?;
    let mut circle = CIRCLE.load(deps.storage)?;
    expect_status(&circle, CircleStatus::Running)?;
    let sender = info.sender.to_string();
    let mut members = MEMBERS.load(deps.storage)?;
    let member = members
        .iter()
        .find(|m| m.address == sender)
        .ok_or_else(|| ContractError::NotMember {
            address: sender.clone(),
        })?;
    if member.defaulted {
        return Err(ContractError::Defaulted { address: sender });
    }
    if PAID.has(deps.storage, (circle.round, &sender)) {
        return Err(ContractError::AlreadyPaid {
            round: circle.round,
        });
    }
    match info.funds.as_slice() {
        [c] if c.denom == MEC_DENOM && c.amount == cfg.contribution => {}
        _ => {
            return Err(ContractError::WrongContribution {
                expected: cfg.contribution,
            })
        }
    }
    // The bond must still be in place and locked through this round.
    require_bond(
        &deps.querier,
        &sender,
        member.deposit_id,
        cfg.bond_min,
        deadline(&cfg, &circle),
    )?;

    PAID.save(deps.storage, (circle.round, &sender), &true)?;
    circle.collected += cfg.contribution;
    circle.paid_count += 1;

    let mut res = Response::new()
        .add_attribute("action", "contribute")
        .add_attribute("member", sender)
        .add_attribute("round", circle.round.to_string());
    let active = members.iter().filter(|m| !m.defaulted).count() as u32;
    if circle.paid_count == active {
        let msgs = settle(deps.storage, &env, &cfg, &mut circle, &mut members)?;
        res = res.add_messages(msgs).add_attribute("settled", "true");
        MEMBERS.save(deps.storage, &members)?;
    }
    CIRCLE.save(deps.storage, &circle)?;
    Ok(res)
}

fn close_round(deps: DepsMut, env: Env) -> Result<Response, ContractError> {
    let cfg = CONFIG.load(deps.storage)?;
    let mut circle = CIRCLE.load(deps.storage)?;
    expect_status(&circle, CircleStatus::Running)?;
    let due = deadline(&cfg, &circle);
    if env.block.time < due {
        return Err(ContractError::RoundStillOpen {
            round: circle.round,
            deadline: due,
        });
    }
    let mut members = MEMBERS.load(deps.storage)?;
    let mut defaulters = vec![];
    for m in members.iter_mut().filter(|m| !m.defaulted) {
        if !PAID.has(deps.storage, (circle.round, &m.address)) {
            m.defaulted = true;
            defaulters.push(m.address.clone());
        }
    }
    let round = circle.round;
    let msgs = settle(deps.storage, &env, &cfg, &mut circle, &mut members)?;
    MEMBERS.save(deps.storage, &members)?;
    CIRCLE.save(deps.storage, &circle)?;
    Ok(Response::new()
        .add_messages(msgs)
        .add_attribute("action", "close_round")
        .add_attribute("round", round.to_string())
        .add_attribute("defaulted", defaulters.join(",")))
}

/// Pays the round's pot (or refunds it when the recipient defaulted) and moves
/// to the next recipient who has not defaulted.
fn settle(
    storage: &dyn Storage,
    env: &Env,
    cfg: &Config,
    circle: &mut Circle,
    members: &mut [Member],
) -> StdResult<Vec<BankMsg>> {
    let mut msgs = vec![];
    let idx = circle.round as usize;
    if !circle.collected.is_zero() {
        if members[idx].defaulted {
            for m in members.iter() {
                if PAID.has(storage, (circle.round, &m.address)) {
                    msgs.push(send(&m.address, cfg.contribution));
                }
            }
        } else {
            members[idx].received += circle.collected;
            msgs.push(send(&members[idx].address, circle.collected));
        }
    }
    let n = members.len() as u32;
    let mut next = circle.round + 1;
    while next < n && members[next as usize].defaulted {
        next += 1;
    }
    circle.round = next;
    circle.collected = Uint128::zero();
    circle.paid_count = 0;
    circle.round_started = env.block.time;
    if next >= n {
        circle.status = CircleStatus::Finished;
    }
    Ok(msgs)
}

fn send(to: &str, amount: Uint128) -> BankMsg {
    BankMsg::Send {
        to_address: to.to_string(),
        amount: coins(amount.u128(), MEC_DENOM),
    }
}

fn deadline(cfg: &Config, circle: &Circle) -> Timestamp {
    circle.round_started.plus_seconds(cfg.round_seconds)
}

fn expect_status(circle: &Circle, want: CircleStatus) -> Result<(), ContractError> {
    if circle.status != want {
        return Err(ContractError::WrongStatus {
            status: circle.status.clone(),
        });
    }
    Ok(())
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn query(deps: Deps, _env: Env, msg: QueryMsg) -> StdResult<Binary> {
    match msg {
        QueryMsg::Config {} => {
            let c = CONFIG.load(deps.storage)?;
            to_json_binary(&ConfigResponse {
                min_level: c.min_level,
                contribution: c.contribution,
                max_members: c.max_members,
                round_seconds: c.round_seconds,
                bond_min: c.bond_min,
            })
        }
        QueryMsg::Circle {} => {
            let cfg = CONFIG.load(deps.storage)?;
            let circle = CIRCLE.load(deps.storage)?;
            let members = MEMBERS.load(deps.storage)?;
            let running = circle.status == CircleStatus::Running;
            to_json_binary(&CircleResponse {
                recipient: running.then(|| members[circle.round as usize].address.clone()),
                round_deadline: running.then(|| deadline(&cfg, &circle)),
                status: circle.status,
                round: circle.round,
                collected: circle.collected,
                members,
            })
        }
        QueryMsg::Member { address } => {
            let circle = CIRCLE.load(deps.storage)?;
            let member = MEMBERS
                .load(deps.storage)?
                .into_iter()
                .find(|m| m.address == address);
            to_json_binary(&MemberResponse {
                member,
                paid_this_round: PAID.has(deps.storage, (circle.round, &address)),
            })
        }
    }
}
