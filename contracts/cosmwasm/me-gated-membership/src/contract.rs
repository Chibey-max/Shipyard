#[cfg(not(feature = "library"))]
use cosmwasm_std::entry_point;
use cosmwasm_std::{
    to_json_binary, Binary, Deps, DepsMut, Env, MessageInfo, Order, Response, StdError, StdResult,
};
use cw_storage_plus::Bound;
use shipyard_me_id::{require_me_id, require_me_id_via_main, MeIdError, MeIdInfo};
use thiserror::Error;

use crate::msg::{
    ConfigResponse, ExecuteMsg, InstantiateMsg, Member, MemberResponse, MembersResponse, QueryMsg,
};
use crate::state::{Config, CONFIG, MEMBERS, SEATS};

#[derive(Error, Debug, PartialEq)]
pub enum ContractError {
    #[error("{0}")]
    Std(#[from] StdError),
    #[error("{0}")]
    MeId(#[from] MeIdError),
    #[error("{address} is already a member")]
    AlreadyMember { address: String },
    #[error("this ME ID already holds a seat (held by {holder})")]
    SeatTaken { holder: String },
    #[error("{address} is not a member")]
    NotMember { address: String },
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
            member_count: 0,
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
    let sender = info.sender.to_string();
    match msg {
        ExecuteMsg::Join {} => {
            let cfg = CONFIG.load(deps.storage)?;
            let me = require_me_id(&deps.querier, &sender, cfg.min_level)?;
            seat(deps, env, sender, me)
        }
        ExecuteMsg::JoinAsSubAccount { main } => {
            let cfg = CONFIG.load(deps.storage)?;
            let main = deps.api.addr_validate(&main)?;
            let me = require_me_id_via_main(
                &deps.querier,
                deps.api,
                main.as_str(),
                &sender,
                cfg.min_level,
            )?;
            seat(deps, env, sender, me)
        }
        ExecuteMsg::Leave {} => {
            let member = MEMBERS.may_load(deps.storage, &sender)?.ok_or_else(|| {
                ContractError::NotMember {
                    address: sender.clone(),
                }
            })?;
            MEMBERS.remove(deps.storage, &sender);
            SEATS.remove(deps.storage, &member.did);
            CONFIG.update(deps.storage, |mut c| -> StdResult<_> {
                c.member_count -= 1;
                Ok(c)
            })?;
            Ok(Response::new()
                .add_attribute("action", "leave")
                .add_attribute("member", sender))
        }
    }
}

fn seat(deps: DepsMut, env: Env, sender: String, me: MeIdInfo) -> Result<Response, ContractError> {
    if MEMBERS.has(deps.storage, &sender) {
        return Err(ContractError::AlreadyMember { address: sender });
    }
    if let Some(holder) = SEATS.may_load(deps.storage, &me.did)? {
        return Err(ContractError::SeatTaken { holder });
    }
    let member = Member {
        address: sender.clone(),
        did: me.did.clone(),
        level: me.kyc_level,
        joined_at: env.block.time.seconds(),
    };
    MEMBERS.save(deps.storage, &sender, &member)?;
    SEATS.save(deps.storage, &me.did, &sender)?;
    CONFIG.update(deps.storage, |mut c| -> StdResult<_> {
        c.member_count += 1;
        Ok(c)
    })?;
    Ok(Response::new()
        .add_attribute("action", "join")
        .add_attribute("member", sender)
        .add_attribute("level", me.kyc_level.as_number().to_string()))
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn query(deps: Deps, _env: Env, msg: QueryMsg) -> StdResult<Binary> {
    match msg {
        QueryMsg::Config {} => {
            let c = CONFIG.load(deps.storage)?;
            to_json_binary(&ConfigResponse {
                min_level: c.min_level,
                member_count: c.member_count,
            })
        }
        QueryMsg::Member { address } => to_json_binary(&MemberResponse {
            member: MEMBERS.may_load(deps.storage, &address)?,
        }),
        QueryMsg::Members { start_after, limit } => {
            let limit = limit.unwrap_or(30).min(100) as usize;
            let start = start_after.as_deref().map(Bound::exclusive);
            let members = MEMBERS
                .range(deps.storage, start, None, Order::Ascending)
                .take(limit)
                .map(|r| r.map(|(_, m)| m))
                .collect::<StdResult<Vec<_>>>()?;
            to_json_binary(&MembersResponse { members })
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use cosmwasm_std::from_json;
    use cosmwasm_std::testing::{mock_env, mock_info};
    use shipyard_me_id::mock::mock_me_deps;
    use shipyard_me_id::{DidStatus, KycLevel};

    #[test]
    fn only_verified_people_join_once() {
        let mut deps = mock_me_deps();
        let alice = deps.api.addr_make("alice").to_string();
        let bob = deps.api.addr_make("bob").to_string();
        let carol = deps.api.addr_make("carol").to_string();
        let alice_sub = deps.api.addr_make("alice_sub").to_string();
        deps.querier.set_me_id_info(MeIdInfo {
            did: "did:me:alice".into(),
            address: alice.clone(),
            status: DidStatus::Active,
            kyc_level: KycLevel::One,
            sub_account: alice_sub.clone(),
        });
        deps.querier.set_me_id(&carol, KycLevel::None);

        instantiate(
            deps.as_mut(),
            mock_env(),
            mock_info("admin", &[]),
            InstantiateMsg {
                min_level: KycLevel::One,
            },
        )
        .unwrap();

        // Verified person joins.
        execute(
            deps.as_mut(),
            mock_env(),
            mock_info(&alice, &[]),
            ExecuteMsg::Join {},
        )
        .unwrap();
        // No ME ID: rejected.
        let e = execute(
            deps.as_mut(),
            mock_env(),
            mock_info(&bob, &[]),
            ExecuteMsg::Join {},
        )
        .unwrap_err();
        assert_eq!(
            e,
            ContractError::MeId(MeIdError::NotFound {
                address: bob.clone()
            })
        );
        // Level too low: rejected.
        let e = execute(
            deps.as_mut(),
            mock_env(),
            mock_info(&carol, &[]),
            ExecuteMsg::Join {},
        )
        .unwrap_err();
        assert!(matches!(
            e,
            ContractError::MeId(MeIdError::LevelTooLow { .. })
        ));
        // Same person through a sub-account: one seat per ME ID.
        let e = execute(
            deps.as_mut(),
            mock_env(),
            mock_info(&alice_sub, &[]),
            ExecuteMsg::JoinAsSubAccount {
                main: alice.clone(),
            },
        )
        .unwrap_err();
        assert_eq!(
            e,
            ContractError::SeatTaken {
                holder: alice.clone()
            }
        );

        // Leave frees the seat; the sub-account can then take it.
        execute(
            deps.as_mut(),
            mock_env(),
            mock_info(&alice, &[]),
            ExecuteMsg::Leave {},
        )
        .unwrap();
        execute(
            deps.as_mut(),
            mock_env(),
            mock_info(&alice_sub, &[]),
            ExecuteMsg::JoinAsSubAccount {
                main: alice.clone(),
            },
        )
        .unwrap();

        let c: ConfigResponse =
            from_json(query(deps.as_ref(), mock_env(), QueryMsg::Config {}).unwrap()).unwrap();
        assert_eq!(c.member_count, 1);
        let m: MembersResponse = from_json(
            query(
                deps.as_ref(),
                mock_env(),
                QueryMsg::Members {
                    start_after: None,
                    limit: None,
                },
            )
            .unwrap(),
        )
        .unwrap();
        assert_eq!(m.members[0].address, alice_sub);
    }
}
