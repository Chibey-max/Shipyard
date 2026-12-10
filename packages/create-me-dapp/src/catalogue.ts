/**
 * The templates create-me-dapp turns into projects (PRD TPL-01 to TPL-04) and the ME testnet
 * settings baked into every project. The ids and languages match shipyard-mcp's list_templates,
 * and the network values match @shipyard-me/sdk; the tests check both.
 */
export type Language = "rust" | "solidity";

export const LANGUAGES: Record<Language, { label: string; hint: string }> = {
  solidity: { label: "Solidity", hint: "ME EVM, built with Foundry" },
  rust: { label: "Rust", hint: "CosmWasm on ME Hub" },
};

export interface SolidityTemplate {
  /** Contract name, as `shipyard deploy --contract` takes it */
  contract: string;
  /** Paths under contracts/solidity */
  source: string;
  tests: string[];
  /** Constructor arguments for `shipyard deploy --args` */
  args: string;
}

export interface RustTemplate {
  /** Crate folder under contracts/cosmwasm */
  crate: string;
  /** Instantiate message for `shipyard deploy --args` */
  instantiate: string;
}

export interface Template {
  id: string;
  name: string;
  requirement: string;
  /** In shipyard-mcp's order: the first one is the default */
  languages: Language[];
  summary: string;
  /** How the contract behaves, one line each, for the project README */
  howItWorks: Partial<Record<Language, string[]>>;
  solidity?: SolidityTemplate;
  rust?: RustTemplate;
}

export const TESTNET = {
  label: "ME testnet",
  chainId: "mechain_400-1",
  evmChainId: 400,
  rpc: "https://beta-hub-26657.explorer-testnet.me",
  rest: "https://beta-hub-1317.explorer-testnet.me",
  evmRpc: "https://beta-hub-8545.explorer-testnet.me",
  explorer: "https://www.explorer-testnet.me",
  faucet: "https://www.mec.me/en-US/faucet",
  denom: "umec",
  decimals: 8,
  /** Shipyard's MeIdRegistry, 2 of 3 attesters (evidence/testnet-deploys.md) */
  registry: "0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F",
} as const;

const REGISTRY = TESTNET.registry;

export const TEMPLATES: Template[] = [
  {
    id: "membership",
    name: "ME ID membership",
    requirement: "TPL-01",
    languages: ["rust", "solidity"],
    summary: "Only verified people join, and each ME ID holds one seat.",
    howItWorks: {
      rust: [
        "`Join {}` needs an ACTIVE ME ID at `min_level` or higher; a second wallet of the same person is refused.",
        "`JoinAsSubAccount { main }` lets a linked sub-account join on its main account's ME ID.",
        "`Leave {}` frees the membership. Queries: `Config {}`, `Member { address }`, `Members { start_after, limit }`.",
      ],
      solidity: [
        "`join()` works for a wallet already verified in the registry; `joinWithProof(att, sigs)` verifies and joins in one transaction.",
        "Each ME ID holds one seat: a second wallet of the same person is refused, even after leaving.",
        "`isActiveMember(account)` is false once the member's proof in the registry expires.",
      ],
    },
    solidity: {
      contract: "MeIdMembership",
      source: "src/templates/MeIdMembership.sol",
      tests: ["test/MeIdMembership.t.sol"],
      args: `["${REGISTRY}", 1]`,
    },
    rust: { crate: "me-gated-membership", instantiate: '{"min_level":"one"}' },
  },
  {
    id: "poll",
    name: "One-human-one-vote poll",
    requirement: "TPL-02",
    languages: ["solidity"],
    summary: "Each ME ID votes once, however many wallets it has.",
    howItWorks: {
      solidity: [
        "`vote(option)` works for a wallet already verified in the registry; `voteWithProof(option, att, sigs)` verifies and votes in one transaction.",
        "The vote takes the seat of the voter's ME ID, so a second wallet of the same person cannot vote again.",
        "`options()`, `results()`, `voteOf(voter)` and `isOpen()` read the poll. `endsAt` of 0 keeps it open.",
      ],
    },
    solidity: {
      contract: "OneHumanOneVotePoll",
      source: "src/templates/OneHumanOneVotePoll.sol",
      tests: ["test/OneHumanOneVotePoll.t.sol"],
      args: `["${REGISTRY}", "Which option?", ["yes", "no"], 1, 0]`,
    },
  },
  {
    id: "escrow",
    name: "Escrow",
    requirement: "TPL-03",
    languages: ["rust"],
    summary: "Payment held until release or refund; buyer and seller both need an ME ID.",
    howItWorks: {
      rust: [
        "`Create { seller, description, deadline }` with MEC attached opens a deal; the sender is the buyer. Both sides need an ACTIVE ME ID at `min_level`.",
        "`Release { id }`: the buyer pays the seller, whose ME ID is checked again at that moment.",
        "`Refund { id }`: the seller at any time, or the buyer once the deadline has passed. Queries: `Config {}`, `Escrow { id }`, `Escrows { party, start_after, limit }`.",
      ],
    },
    rust: { crate: "me-escrow", instantiate: '{"min_level":"one"}' },
  },
  {
    id: "savings-circle",
    name: "Savings circle",
    requirement: "TPL-04",
    languages: ["rust"],
    summary: "Members take turns receiving the pot; one human, one seat; a fixed-deposit bond backs each seat.",
    howItWorks: {
      rust: [
        "`Join { deposit_id }` needs an ACTIVE ME ID, one seat per ME ID, and a fixed deposit of at least `bond_min` umec that stays locked for `max_members` rounds.",
        "The circle starts when full. Each round every member sends `Contribute {}` with exactly `contribution` umec, and the pot goes to that round's member.",
        "`CloseRound {}` after the deadline drops members who did not pay. `Leave {}` works before the start. Queries: `Config {}`, `Circle {}`, `Member { address }`.",
        "ME lets a contract read one fixed deposit by owner and ID, not list them. Find yours with `GET /metaearth/wstaking/fixed_deposit_by_acct/<me1...>/NOT_EXPIRED` on the Hub REST endpoint.",
      ],
    },
    rust: {
      crate: "me-savings-circle",
      instantiate: '{"min_level":"one","contribution":"100000000","max_members":5,"round_seconds":604800,"bond_min":"500000000"}',
    },
  },
];

/** The Rust kit every Rust template depends on (contracts/cosmwasm/me-id). */
export const RUST_KIT = { folder: "me-id", crate: "shipyard-me-id" } as const;

export function findTemplate(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

export function isLanguage(v: string): v is Language {
  return v === "rust" || v === "solidity";
}
