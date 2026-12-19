/**
 * The four create-me-dapp templates (TPL-01 to TPL-04), for the Templates page and the docs.
 * Mirrors packages/create-me-dapp/src/catalogue.ts, plus where each one is live on ME testnet
 * (evidence/claims.json, checked by `shipyard verify`).
 */
import { DEPLOYED } from "./docs";

export type TemplateLang = "solidity" | "rust";

export type TemplateVariant = {
  lang: TemplateLang;
  /** What `npx create-me-dapp` writes, without vendored libraries */
  files: string[];
  /** The file the preview shows, and a short excerpt of it */
  previewFile: string;
  preview: string;
  /** `shipyard deploy` for this variant */
  deploy: string;
  /** Live on ME testnet */
  live: string;
  liveLabel: string;
};

export type ShipyardTemplate = {
  id: string;
  name: string;
  requirement: string;
  summary: string;
  minLevel: number;
  howItWorks: string[];
  variants: TemplateVariant[];
};

const SOL_FILES = (main: string) => [
  `src/${main}.sol`,
  "src/me-id/MeIdGated.sol",
  "src/me-id/IMeIdRegistry.sol",
  "src/me-id/MeIdAttestation.sol",
  "src/me-id/MeIdRegistry.sol",
  `test/${main}.t.sol`,
  "test/utils/RegistryFixture.sol",
  "foundry.toml",
  ".env.example",
  "README.md",
];

const RUST_FILES = (tests: boolean) => [
  "src/contract.rs",
  "src/msg.rs",
  "src/state.rs",
  "src/lib.rs",
  ...(tests ? ["src/tests.rs"] : []),
  "vendor/shipyard-me-id/",
  "Cargo.toml",
  "Cargo.lock",
  "rust-toolchain.toml",
  ".cargo/config.toml",
  ".env.example",
  "README.md",
];

const REGISTRY = DEPLOYED.registry;

export const TEMPLATES: ShipyardTemplate[] = [
  {
    id: "membership",
    name: "ME ID membership",
    requirement: "TPL-01",
    summary: "Only verified people join, and each ME ID holds one seat.",
    minLevel: 1,
    howItWorks: [
      "Joining needs an active ME ID at the contract's level or higher.",
      "Each ME ID holds one seat: a second wallet of the same person is refused.",
      "Rust: a linked sub-account joins on its main account's ME ID. Solidity: membership lapses when the member's proof expires.",
    ],
    variants: [
      {
        lang: "solidity",
        files: SOL_FILES("MeIdMembership"),
        previewFile: "src/MeIdMembership.sol",
        preview: `/// Join with a proof already in the registry.
function join() external onlyMeId(minLevel) {
    _join();
}

/// Verify and join in one transaction, with a fresh 2 of 3 proof from the attesters.
function joinWithProof(MeIdAttestation calldata att, bytes[] calldata sigs)
    external
    withMeId(att, sigs, minLevel)
{
    _join();
}`,
        deploy: `shipyard deploy --contract MeIdMembership --args '["${REGISTRY}", 1]'`,
        live: DEPLOYED.solMembership,
        liveLabel: "MeIdMembership on ME EVM",
      },
      {
        lang: "rust",
        files: RUST_FILES(false),
        previewFile: "src/contract.rs",
        preview: `ExecuteMsg::Join {} => {
    let cfg = CONFIG.load(deps.storage)?;
    let me = require_me_id(&deps.querier, &sender, cfg.min_level)?;
    seat(deps, env, sender, me)
}
ExecuteMsg::JoinAsSubAccount { main } => {
    let cfg = CONFIG.load(deps.storage)?;
    let main = deps.api.addr_validate(&main)?;
    let me = require_me_id_via_main(&deps.querier, deps.api, main.as_str(), &sender, cfg.min_level)?;
    seat(deps, env, sender, me)
}`,
        deploy: `shipyard deploy --args '{"min_level":"one"}'`,
        live: DEPLOYED.cwMembership,
        liveLabel: "me-gated-membership on ME Hub",
      },
    ],
  },
  {
    id: "poll",
    name: "One-human-one-vote poll",
    requirement: "TPL-02",
    summary: "Each ME ID votes once, however many wallets it has.",
    minLevel: 1,
    howItWorks: [
      "vote(option) works for a wallet already verified in the registry; voteWithProof verifies and votes in one transaction.",
      "The vote takes the seat of the voter's ME ID, so a second wallet of the same person cannot vote again.",
      "options(), results(), voteOf(voter) and isOpen() read the poll. An endsAt of 0 keeps it open.",
    ],
    variants: [
      {
        lang: "solidity",
        files: SOL_FILES("OneHumanOneVotePoll"),
        previewFile: "src/OneHumanOneVotePoll.sol",
        preview: `function vote(uint256 option) external onlyMeId(minLevel) {
    _vote(option);
}

function _vote(uint256 option) private {
    if (endsAt != 0 && block.timestamp >= endsAt) revert PollClosed(endsAt);
    if (option >= _options.length) revert NoSuchOption(option);
    if (_voteOf[msg.sender] != 0) revert AlreadyVoted(msg.sender);
    bytes32 did = _callerDid();
    oneHumanOneSeat(did); // reverts with SeatTaken for a second wallet of the same person
    _voteOf[msg.sender] = option + 1;
    _tally[option] += 1;
    emit Voted(msg.sender, did, option);
}`,
        deploy: `shipyard deploy --contract OneHumanOneVotePoll --args '["${REGISTRY}", "Which option?", ["yes", "no"], 1, 0]'`,
        live: DEPLOYED.poll,
        liveLabel: "OneHumanOneVotePoll on ME EVM",
      },
    ],
  },
  {
    id: "escrow",
    name: "Escrow",
    requirement: "TPL-03",
    summary: "Payment held until release or refund. Buyer and seller both need an ME ID.",
    minLevel: 1,
    howItWorks: [
      "Create { seller, description, deadline } with MEC attached opens a deal; the sender is the buyer.",
      "Release { id }: the buyer pays the seller, whose ME ID is checked again at that moment.",
      "Refund { id }: the seller at any time, or the buyer once the deadline has passed.",
    ],
    variants: [
      {
        lang: "rust",
        files: RUST_FILES(true),
        previewFile: "src/contract.rs",
        preview: `let buyer = info.sender.to_string();
if seller == buyer {
    return Err(ContractError::SelfDeal {});
}
if deadline <= env.block.time {
    return Err(ContractError::DeadlineInPast {});
}

let mut cfg = CONFIG.load(deps.storage)?;
// ME ID on both sides: the buyer opening the deal and the seller being paid.
require_me_id(&deps.querier, &buyer, cfg.min_level)?;
require_me_id(&deps.querier, &seller, cfg.min_level)?;`,
        deploy: `shipyard deploy --args '{"min_level":"one"}'`,
        live: DEPLOYED.escrow,
        liveLabel: "me-escrow on ME Hub",
      },
    ],
  },
  {
    id: "savings-circle",
    name: "Savings circle",
    requirement: "TPL-04",
    summary: "Members take turns receiving the pot. One human, one seat, and a fixed-deposit bond behind each seat.",
    minLevel: 1,
    howItWorks: [
      "Join { deposit_id } needs an active ME ID, one seat per ME ID, and a fixed deposit of at least bond_min that stays locked for the whole circle.",
      "The circle starts when full. Each round every member sends Contribute {} with exactly the contribution, and the pot goes to that round's member.",
      "CloseRound {} after the deadline drops members who did not pay. Leave {} works before the start.",
    ],
    variants: [
      {
        lang: "rust",
        files: RUST_FILES(true),
        previewFile: "src/contract.rs",
        preview: `let me = require_me_id(&deps.querier, &sender, cfg.min_level)?;
if let Some(holder) = SEATS.may_load(deps.storage, &me.did)? {
    return Err(ContractError::SeatTaken { holder });
}
// The bond must stay locked for the longest the circle can run from now.
let until = env
    .block
    .time
    .plus_seconds(cfg.round_seconds * cfg.max_members as u64);
require_bond(&deps.querier, &sender, deposit_id, cfg.bond_min, until)?;

SEATS.save(deps.storage, &me.did, &sender)?;`,
        deploy: `shipyard deploy --args '{"min_level":"one","contribution":"100000000","max_members":5,"round_seconds":604800,"bond_min":"500000000"}'`,
        live: DEPLOYED.circle,
        liveLabel: "me-savings-circle on ME Hub",
      },
    ],
  },
];

export const LANG_LABEL: Record<TemplateLang, string> = { solidity: "Solidity", rust: "Rust" };

export const scaffoldCommand = (id: string, lang: TemplateLang) => `npx create-me-dapp my-app --template ${id} --lang ${lang}`;
