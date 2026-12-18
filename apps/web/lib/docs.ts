/**
 * The docs sidebar, search index and previous/next order. One entry per page under /docs.
 * `keywords` feed the Ctrl+K search: package names, commands and the words people type when stuck.
 */
export type DocPage = { slug: string; title: string; summary: string; keywords: string };
export type DocGroup = { title: string; pages: DocPage[] };

export const DOC_GROUPS: DocGroup[] = [
  {
    title: "Start here",
    pages: [
      { slug: "", title: "Overview", summary: "What Shipyard is, its packages, and where to begin.", keywords: "introduction packages npm crate install" },
      { slug: "quickstart", title: "Quickstart", summary: "From nothing to an ME ID gated contract on testnet in five steps.", keywords: "get started install faucet create-me-dapp scaffold first contract" },
      { slug: "concepts", title: "Concepts", summary: "ME ID, levels, sub-accounts, addresses and MEC.", keywords: "me id kyc level did sub-account address me1 0x mec umec decimals" },
    ],
  },
  {
    title: "Build",
    pages: [
      { slug: "rust-kit", title: "ME ID Kit for Rust", summary: "shipyard-me-id: ME ID, bonds and regions in CosmWasm.", keywords: "shipyard-me-id crate cosmwasm require_me_id require_bond require_me_id_via_main fixed deposit region mock" },
      { slug: "solidity-kit", title: "ME ID Kit for Solidity", summary: "@shipyard-me/contracts: MeIdRegistry and MeIdGated.", keywords: "@shipyard-me/contracts solidity evm registry MeIdGated onlyMeId withMeId oneHumanOneSeat foundry hardhat paris" },
      { slug: "sdk", title: "TypeScript SDK", summary: "@shipyard-me/sdk: chain client, ME ID reads, units and attest.", keywords: "@shipyard-me/sdk typescript javascript readMeId RestClient AttestClient convertAddress mecToUmec" },
      { slug: "verify", title: "Verify and the attester API", summary: "How a wallet gets a 2 of 3 proof, and the HTTP API behind it.", keywords: "attester api challenge attest relay health metamask keplr me pass transfer eip-712 proof" },
      { slug: "templates", title: "Templates", summary: "Membership, poll, escrow and savings circle, live on testnet.", keywords: "create-me-dapp template membership poll escrow savings-circle scaffold" },
    ],
  },
  {
    title: "Tools",
    pages: [
      { slug: "cli", title: "CLI reference", summary: "Every shipyard command, flag and refusal code.", keywords: "@shipyard-me/cli shipyard meid balance tx convert compile test deploy attest doctor verify config login notify announce" },
      { slug: "mcp", title: "MCP server", summary: "shipyard-mcp for Claude Code, Cursor and other agents.", keywords: "shipyard-mcp mcp claude code cursor agent tools model context protocol" },
      { slug: "doctor", title: "Doctor", summary: "Cause, fix and sources for any ME error.", keywords: "@shipyard-me/doctor doctor error fix rules diagnose scan eval" },
      { slug: "telegram", title: "Telegram bot and ME ID Gate", summary: "Admit only verified people to a group, and use Shipyard in chat.", keywords: "telegram bot gate group join /gate /meid /link Shipyard_ME_bot" },
      { slug: "signals", title: "Signals", summary: "Deploy reports, announcements and chain alerts in Telegram.", keywords: "signals alerts watch notify announce login telegram reports" },
    ],
  },
  {
    title: "Reference",
    pages: [
      { slug: "network", title: "Network reference", summary: "Chain IDs, endpoints, fees, decimals and contract addresses.", keywords: "chain id mechain_400-1 400 rest rpc evm explorer faucet fees gas addresses registry" },
      { slug: "troubleshooting", title: "Troubleshooting", summary: "The ME traps, and the fix for each.", keywords: "error trap 403 user-agent fee decimals push0 signext float 800 kb stargate did not found" },
    ],
  },
];

export const DOC_PAGES: DocPage[] = DOC_GROUPS.flatMap((g) => g.pages);

export const docHref = (slug: string) => (slug ? `/docs/${slug}` : "/docs");

/** Previous and next page in sidebar order. */
export function neighbours(slug: string): { prev: DocPage | null; next: DocPage | null } {
  const i = DOC_PAGES.findIndex((p) => p.slug === slug);
  if (i < 0) return { prev: null, next: null };
  return { prev: DOC_PAGES[i - 1] ?? null, next: DOC_PAGES[i + 1] ?? null };
}

export const pageFor = (slug: string) => DOC_PAGES.find((p) => p.slug === slug);

/** Shipyard's live testnet deployments, as `shipyard verify` checks them (evidence/claims.json). */
export const DEPLOYED = {
  registry: "0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F",
  poll: "0xc128B226B6e872c49019C954513449F703171D4c",
  solMembership: "0xD0607842676e753c7458f7141aaf16B0F95f119B",
  example: "me1hf9sthktjpdd84fruely0pdqlv8gcxhpx2rm5rhmt42gt64v8g7swxgrg5",
  cwMembership: "me13c0qymncwge9y7d6jz8eyp5fj9cxm83yezycavf5k4g5t2pywwksmy3p9n",
  escrow: "me19lnz6jqczuwcersayv0mplgk47qzfaql0832d4la2hny4l4su9tsu46pt3",
  circle: "me1sl04jnufm7c8gzk7u3asdh2m9xphrk5y7h9kazdklz6u3lf3twlsj2puaa",
} as const;

export const SIGNER_URLS = [
  { name: "Signer 1 (Render, also the relayer)", url: "https://shipyard-attester-render.onrender.com" },
  { name: "Signer 2 (Cloudflare Workers)", url: "https://shipyard-attester.shipyard-me-attester.workers.dev" },
  { name: "Signer 3 (Vercel)", url: "https://shipyard-attester.vercel.app" },
] as const;

export const DOCTOR_API = "https://shipyard-doctor.onrender.com";
export const BOT_USERNAME = "Shipyard_ME_bot";
export const BOT_LINK = `https://t.me/${BOT_USERNAME}`;
export const NPM = (name: string) => `https://www.npmjs.com/package/${name}`;
export const CRATE = "https://crates.io/crates/shipyard-me-id";
export const REPO_EDIT = "https://github.com/Chibey-max/Shipyard/issues/new";
