import type { Metadata } from "next";
import { CodeBlock, CodeTabs } from "@/components/shipyard/code-block";
import { Callout } from "@/components/shipyard/callout";
import { Addr, Block, C, DocHeader, DocLink, Ext, H2, H3, Prose, Table } from "@/components/docs/prose";
import { CRATE, DEPLOYED } from "@/lib/docs";

export const metadata: Metadata = { title: "ME ID Kit for Rust" };

const JOIN = `use shipyard_me_id::{require_me_id, KycLevel};

pub fn join(deps: DepsMut, info: MessageInfo) -> Result<Response, ContractError> {
    require_me_id(&deps.querier, info.sender.as_str(), KycLevel::One)?;
    // only verified people reach this line
    Ok(Response::new().add_attribute("action", "join"))
}`;

const ERRORS = `use shipyard_me_id::MeIdError;

#[derive(thiserror::Error, Debug)]
pub enum ContractError {
    #[error(transparent)]
    MeId(#[from] MeIdError),   // NotFound, Inactive, LevelTooLow, NotSubAccount, ...
    // your own errors
}`;

const SUB = `use shipyard_me_id::{require_me_id_via_main, KycLevel};

// The sender is a linked sub-account; the person names their main address.
pub fn join_as_sub_account(deps: DepsMut, info: MessageInfo, main: String) -> Result<Response, ContractError> {
    let id = require_me_id_via_main(&deps.querier, deps.api, &main, info.sender.as_str(), KycLevel::One)?;
    // id.did identifies the person: key seats by it, not by the wallet
    Ok(Response::new())
}`;

const BOND = `use cosmwasm_std::{Timestamp, Uint128};
use shipyard_me_id::require_bond;

// The deposit must belong to the sender, hold at least 5 MEC, and stay locked for 30 days.
let until = env.block.time.plus_days(30);
require_bond(&deps.querier, info.sender.as_str(), deposit_id, Uint128::new(500_000_000), until)?;`;

const MOCK = `use shipyard_me_id::{mock::mock_me_deps, KycLevel};

#[test]
fn verified_people_join() {
    let mut deps = mock_me_deps();
    deps.querier.set_me_id("me1alice...", KycLevel::One);
    // instantiate, then execute Join as me1alice...: passes
    // execute Join as anyone else: MeIdError::NotFound
}`;

export default function RustKit() {
  return (
    <>
      <DocHeader slug="rust-kit" eyebrow="Build" />

      <Prose>
        <p>
          <Ext href={CRATE}>shipyard-me-id</Ext> reads ME Hub&apos;s identity and staking modules from inside a CosmWasm contract. One call refuses anyone without an
          active ME ID at the level you ask for. Every call was run against ME testnet: a real ME ID, a linked sub-account and an SCT bond.
        </p>
      </Prose>

      <H2>Install</H2>
      <Block>
        <CodeTabs
          tabs={[
            { label: "Cargo.toml", lang: "toml", code: '[dependencies]\nshipyard-me-id = "0.1"\n\n[dev-dependencies]\nshipyard-me-id = { version = "0.1", features = ["mock"] }' },
            { label: "cargo add", lang: "bash", code: "cargo add shipyard-me-id\ncargo add shipyard-me-id --dev --features mock" },
          ]}
        />
      </Block>

      <H2>Gate a message</H2>
      <Block>
        <CodeBlock lang="rust" title="src/contract.rs" code={JOIN} highlight={[4]} />
      </Block>
      <Prose>
        <p>
          <C>require_me_id</C> returns the <C>MeIdInfo</C> it read, so you can store <C>info.did</C> to give each person one seat. Map its error into yours:
        </p>
      </Prose>
      <Block>
        <CodeBlock lang="rust" title="src/error.rs" code={ERRORS} />
      </Block>

      <H2>API</H2>
      <Table
        head={["Function", "What it does"]}
        rows={[
          [<C key="1">me_id(q, addr)</C>, "Reads an ME ID. No ME ID returns level None; any other failure is an error."],
          [<C key="2">require_me_id(q, addr, min_level)</C>, "Fails unless the ME ID is active and at or above min_level. Returns the MeIdInfo."],
          [<C key="3">require_me_id_via_main(q, api, main, sender, min_level)</C>, "For sub-accounts: checks main's ME ID, and that its linked sub-account is sender."],
          [<C key="4">fixed_deposit(q, addr, id)</C>, "Reads one fixed deposit (MEC locked in ME staking)."],
          [<C key="5">require_bond(q, addr, id, min_umec, until)</C>, "Fails unless the deposit belongs to addr, holds enough umec, and stays locked until until."],
          [<C key="6">region(q, region_id)</C>, "Reads a region (country zone)."],
          [<C key="7">mec_to_umec(mec)</C>, "Whole MEC to umec: mec_to_umec(1) == 100_000_000."],
        ]}
      />

      <H3>Errors</H3>
      <Table
        head={["MeIdError", "When"]}
        rows={[
          [<C key="1">NotFound</C>, "No ME ID (did code 111)"],
          [<C key="2">Inactive</C>, "An ME ID that is not active"],
          [<C key="3">LevelTooLow</C>, "Active, but below the level asked for. Carries have and need."],
          [<C key="4">NotSubAccount</C>, "sender is not the sub-account linked to main's ME ID"],
          [<C key="5">DepositNotOwned, WrongDenom, BondTooSmall, BondUnlocksTooEarly</C>, "require_bond refusals: someone else's deposit, not umec, too small, unlocks too early"],
          [<C key="6">Std</C>, "The chain query failed. Never read as verified, never read as no ME ID."],
        ]}
      />

      <H2>Sub-accounts</H2>
      <Prose>
        <p>
          ME&apos;s ME ID query answers only for main addresses. When the sender is a linked sub-account, ask for the main address too and check the link:
        </p>
      </Prose>
      <Block>
        <CodeBlock lang="rust" code={SUB} highlight={[5]} />
      </Block>

      <H2>Bonds (fixed deposits)</H2>
      <Prose>
        <p>
          A contract can ask for MEC locked in ME staking as a bond, as the savings circle template does. It cannot seize the deposit: the bond proves commitment,
          not collateral.
        </p>
      </Prose>
      <Block>
        <CodeBlock lang="rust" code={BOND} />
      </Block>
      <Callout kind="trap" title="Only SCT deposits are readable" className="mt-6">
        Contracts can read only fixed deposits made with <C>MsgDoFixedDepositForSctPrompt</C>, by owner and ID. They cannot list deposits. Find yours with{" "}
        <C>GET /metaearth/wstaking/fixed_deposit_by_acct/&lt;me1...&gt;/NOT_EXPIRED</C> on the Hub REST endpoint.
      </Callout>

      <H2>Test without a chain</H2>
      <Prose>
        <p>
          The <C>mock</C> feature gives you <C>MockMeQuerier</C> for cw-multi-test and unit tests: set ME IDs, statuses, sub-accounts and deposits, in proto-JSON or raw
          protobuf.
        </p>
      </Prose>
      <Block>
        <CodeBlock lang="rust" title="src/tests.rs" code={MOCK} />
      </Block>

      <H2>Toolchain</H2>
      <Prose>
        <ul>
          <li>Rust 1.78, cosmwasm-std 1.5, target <C>wasm32-unknown-unknown</C>.</li>
          <li>
            Optimise with <C>wasm-opt -Oz --signext-lowering --strip-debug</C>. ME rejects uploads over 800 KB and any wasm with a float instruction; the kit links no
            float code.
          </li>
          <li>
            Keep <C>zeroize</C> at 1.8.1 and <C>base64ct</C> at 1.6.0 in Cargo.lock: newer ones need a newer Rust.
          </li>
        </ul>
      </Prose>
      <Block>
        <CodeBlock lang="bash" code={"cargo update -p zeroize --precise 1.8.1 && cargo update -p base64ct --precise 1.6.0\nshipyard compile   # cargo wasm build + wasm-opt into artifacts/"} />
      </Block>

      <H2>See it live</H2>
      <Prose>
        <p>
          <C>me-id-example</C> exposes every kit call as a free query on testnet, at <Addr value={DEPLOYED.example} />. The CosmWasm templates in{" "}
          <DocLink slug="templates" /> use the kit for real.
        </p>
      </Prose>
    </>
  );
}
