#[cfg(not(feature = "library"))]
use cosmwasm_std::entry_point;
use cosmwasm_std::{
    to_json_binary, Binary, Deps, DepsMut, Env, MessageInfo, Response, StdError, StdResult,
};
use cw_storage_plus::Item;
use shipyard_me_id::{
    fixed_deposit, me_id, region, require_bond, require_me_id, require_me_id_via_main, KycLevel,
    MeIdError, MeIdInfo,
};
use thiserror::Error;

use crate::msg::{CheckResponse, ConfigResponse, ExecuteMsg, InstantiateMsg, QueryMsg};

const MIN_LEVEL: Item<KycLevel> = Item::new("min_level");
const VERIFIED: Item<u64> = Item::new("verified");

#[derive(Error, Debug, PartialEq)]
pub enum ContractError {
    #[error("{0}")]
    Std(#[from] StdError),
    #[error("{0}")]
    MeId(#[from] MeIdError),
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn instantiate(
    deps: DepsMut,
    _env: Env,
    _info: MessageInfo,
    msg: InstantiateMsg,
) -> StdResult<Response> {
    MIN_LEVEL.save(deps.storage, &msg.min_level)?;
    VERIFIED.save(deps.storage, &0)?;
    Ok(Response::new()
        .add_attribute("action", "instantiate")
        .add_attribute("min_level", msg.min_level.as_number().to_string()))
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn execute(
    deps: DepsMut,
    _env: Env,
    info: MessageInfo,
    msg: ExecuteMsg,
) -> Result<Response, ContractError> {
    let min = MIN_LEVEL.load(deps.storage)?;
    let sender = info.sender.to_string();
    let me = match msg {
        ExecuteMsg::Verify {} => require_me_id(&deps.querier, &sender, min)?,
        ExecuteMsg::VerifyAsSubAccount { main } => {
            require_me_id_via_main(&deps.querier, deps.api, &main, &sender, min)?
        }
    };
    VERIFIED.update(deps.storage, |n| StdResult::Ok(n + 1))?;
    Ok(verified(me, &sender))
}

fn verified(me: MeIdInfo, sender: &str) -> Response {
    Response::new()
        .add_attribute("action", "verify")
        .add_attribute("sender", sender)
        .add_attribute("did", me.did)
        .add_attribute("level", me.kyc_level.as_number().to_string())
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn query(deps: Deps, _env: Env, msg: QueryMsg) -> StdResult<Binary> {
    let q = &deps.querier;
    match msg {
        QueryMsg::Config {} => to_json_binary(&ConfigResponse {
            min_level: MIN_LEVEL.load(deps.storage)?,
            verified_count: VERIFIED.load(deps.storage)?,
        }),
        QueryMsg::MeId { address } => to_json_binary(&me_id(q, &address)?),
        QueryMsg::RequireMeId { address, min_level } => {
            to_json_binary(&check(require_me_id(q, &address, min_level))?)
        }
        QueryMsg::RequireMeIdViaMain {
            main,
            sender,
            min_level,
        } => to_json_binary(&check(require_me_id_via_main(
            q, deps.api, &main, &sender, min_level,
        ))?),
        QueryMsg::FixedDeposit { address, id } => to_json_binary(&fixed_deposit(q, &address, id)?),
        QueryMsg::RequireBond {
            address,
            id,
            min_umec,
            until,
        } => to_json_binary(&check(require_bond(q, &address, id, min_umec, until))?),
        QueryMsg::Region { region_id } => to_json_binary(&region(q, &region_id)?),
    }
}

/// A failed check is an answer; a chain error stays an error.
fn check<T>(r: Result<T, MeIdError>) -> StdResult<CheckResponse> {
    match r {
        Ok(_) => Ok(CheckResponse {
            ok: true,
            reason: String::new(),
        }),
        Err(MeIdError::Std(e)) => Err(e),
        Err(e) => Ok(CheckResponse {
            ok: false,
            reason: e.to_string(),
        }),
    }
}
