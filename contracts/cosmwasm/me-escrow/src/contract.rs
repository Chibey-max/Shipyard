#[cfg(not(feature = "library"))]
use cosmwasm_std::entry_point;
use cosmwasm_std::{
    coins, to_json_binary, BankMsg, Binary, Deps, DepsMut, Env, MessageInfo, Order, Response,
    StdError, StdResult, Timestamp, Uint128,
};
use cw_storage_plus::Bound;
use shipyard_me_id::{require_me_id, MeIdError, MEC_DENOM};
use thiserror::Error;

use crate::msg::{
    ConfigResponse, Escrow, EscrowResponse, EscrowStatus, EscrowsResponse, ExecuteMsg,
    InstantiateMsg, QueryMsg,
};
use crate::state::{Config, CONFIG, ESCROWS};

pub const MAX_DESCRIPTION: usize = 280;

#[derive(Error, Debug, PartialEq)]
pub enum ContractError {
    #[error("{0}")]
    Std(#[from] StdError),
    #[error("{0}")]
    MeId(#[from] MeIdError),
    #[error("send exactly one coin in {MEC_DENOM} with a non-zero amount")]
    BadFunds {},
    #[error("buyer and seller must be different accounts")]
    SelfDeal {},
    #[error("deadline must be in the future")]
    DeadlineInPast {},
    #[error("description is longer than {MAX_DESCRIPTION} characters")]
    DescriptionTooLong {},
    #[error("escrow {id} not found")]
    NotFound { id: u64 },
    #[error("escrow {id} is already closed")]
    Closed { id: u64 },
    #[error("only the buyer can release escrow {id}")]
    NotBuyer { id: u64 },
    #[error("escrow {id} can be refunded by the seller, or by the buyer after {deadline}")]
    RefundNotAllowed { id: u64, deadline: Timestamp },
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn instantiate(
    deps: DepsMut,
    _env: Env,
    _info: MessageInfo,
    msg: InstantiateMsg,
) -> StdResult<Response> {
    CONFIG.save(
        deps.storage,
        &Config {
            min_level: msg.min_level,
            escrow_count: 0,
        },
    )?;
    Ok(Response::new()
        .add_attribute("action", "instantiate")
        .add_attribute("min_level", msg.min_level.as_number().to_string()))
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn execute(
    deps: DepsMut,
    env: Env,
    info: MessageInfo,
    msg: ExecuteMsg,
) -> Result<Response, ContractError> {
    match msg {
        ExecuteMsg::Create {
            seller,
            description,
            deadline,
        } => create(deps, env, info, seller, description, deadline),
        ExecuteMsg::Release { id } => release(deps, info, id),
        ExecuteMsg::Refund { id } => refund(deps, env, info, id),
    }
}

fn create(
    deps: DepsMut,
    env: Env,
    info: MessageInfo,
    seller: String,
    description: String,
    deadline: Timestamp,
) -> Result<Response, ContractError> {
    let amount = payment(&info)?;
    let seller = deps.api.addr_validate(&seller)?.to_string();
    let buyer = info.sender.to_string();
    if seller == buyer {
        return Err(ContractError::SelfDeal {});
    }
    if deadline <= env.block.time {
        return Err(ContractError::DeadlineInPast {});
    }
    if description.chars().count() > MAX_DESCRIPTION {
        return Err(ContractError::DescriptionTooLong {});
    }

    let mut cfg = CONFIG.load(deps.storage)?;
    // ME ID on both sides: the buyer opening the deal and the seller being paid.
    require_me_id(&deps.querier, &buyer, cfg.min_level)?;
    require_me_id(&deps.querier, &seller, cfg.min_level)?;

    let id = cfg.escrow_count;
    cfg.escrow_count += 1;
    CONFIG.save(deps.storage, &cfg)?;
    ESCROWS.save(
        deps.storage,
        id,
        &Escrow {
            id,
            buyer: buyer.clone(),
            seller: seller.clone(),
            amount,
            description,
            deadline,
            created_at: env.block.time,
            status: EscrowStatus::Open,
        },
    )?;
    Ok(Response::new()
        .add_attribute("action", "create")
        .add_attribute("id", id.to_string())
        .add_attribute("buyer", buyer)
        .add_attribute("seller", seller)
        .add_attribute("amount", amount.to_string()))
}

fn release(deps: DepsMut, info: MessageInfo, id: u64) -> Result<Response, ContractError> {
    let mut e = load_open(deps.as_ref(), id)?;
    if info.sender.as_str() != e.buyer {
        return Err(ContractError::NotBuyer { id });
    }
    // The seller must still be a verified person when paid.
    let cfg = CONFIG.load(deps.storage)?;
    require_me_id(&deps.querier, &e.seller, cfg.min_level)?;

    e.status = EscrowStatus::Released;
    ESCROWS.save(deps.storage, id, &e)?;
    Ok(Response::new()
        .add_message(BankMsg::Send {
            to_address: e.seller.clone(),
            amount: coins(e.amount.u128(), MEC_DENOM),
        })
        .add_attribute("action", "release")
        .add_attribute("id", id.to_string())
        .add_attribute("to", e.seller))
}

fn refund(deps: DepsMut, env: Env, info: MessageInfo, id: u64) -> Result<Response, ContractError> {
    let mut e = load_open(deps.as_ref(), id)?;
    let sender = info.sender.as_str();
    let allowed = sender == e.seller || (sender == e.buyer && env.block.time >= e.deadline);
    if !allowed {
        return Err(ContractError::RefundNotAllowed {
            id,
            deadline: e.deadline,
        });
    }
    e.status = EscrowStatus::Refunded;
    ESCROWS.save(deps.storage, id, &e)?;
    Ok(Response::new()
        .add_message(BankMsg::Send {
            to_address: e.buyer.clone(),
            amount: coins(e.amount.u128(), MEC_DENOM),
        })
        .add_attribute("action", "refund")
        .add_attribute("id", id.to_string())
        .add_attribute("to", e.buyer))
}

fn payment(info: &MessageInfo) -> Result<Uint128, ContractError> {
    match info.funds.as_slice() {
        [c] if c.denom == MEC_DENOM && !c.amount.is_zero() => Ok(c.amount),
        _ => Err(ContractError::BadFunds {}),
    }
}

fn load_open(deps: Deps, id: u64) -> Result<Escrow, ContractError> {
    let e = ESCROWS
        .may_load(deps.storage, id)?
        .ok_or(ContractError::NotFound { id })?;
    if e.status != EscrowStatus::Open {
        return Err(ContractError::Closed { id });
    }
    Ok(e)
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn query(deps: Deps, _env: Env, msg: QueryMsg) -> StdResult<Binary> {
    match msg {
        QueryMsg::Config {} => {
            let c = CONFIG.load(deps.storage)?;
            to_json_binary(&ConfigResponse {
                min_level: c.min_level,
                escrow_count: c.escrow_count,
            })
        }
        QueryMsg::Escrow { id } => to_json_binary(&EscrowResponse {
            escrow: ESCROWS.may_load(deps.storage, id)?,
        }),
        QueryMsg::Escrows {
            party,
            start_after,
            limit,
        } => {
            let limit = limit.unwrap_or(30).min(100) as usize;
            let start = start_after.map(Bound::exclusive);
            let escrows = ESCROWS
                .range(deps.storage, start, None, Order::Ascending)
                .map(|r| r.map(|(_, e)| e))
                .filter(|r| match (r, &party) {
                    (Ok(e), Some(p)) => &e.buyer == p || &e.seller == p,
                    _ => true,
                })
                .take(limit)
                .collect::<StdResult<Vec<_>>>()?;
            to_json_binary(&EscrowsResponse { escrows })
        }
    }
}
