import { TESTNET } from "./me";

export const REPO_URL = "https://github.com/Chibey-max/Shipyard";

/** Global nav, in the brief's order. Connect wallet is never here: it lives on Verify and the demo. */
/** Docs live in the repo's READMEs until the docs site exists. */
const DOCS = {
  readme: `${REPO_URL}#readme`,
  quickstart: `${REPO_URL}#quick-start`,
  network: `${REPO_URL}#me-network-facts-you-need`,
  rust: `${REPO_URL}/tree/main/contracts/cosmwasm/me-id#readme`,
  solidity: `${REPO_URL}/tree/main/contracts/solidity#readme`,
  cli: `${REPO_URL}/tree/main/packages/cli#readme`,
  mcp: `${REPO_URL}/tree/main/packages/mcp#readme`,
  bot: `${REPO_URL}/tree/main/services/bot#readme`,
};

/** The live Telegram bot (services/bot). */
export const BOT_URL = "https://t.me/Shipyard_ME_bot";

/** Global nav, in the brief's order. Connect wallet is never here: it lives on Verify and the demo. */
export const NAV_LINKS = [
  { href: "/verify", label: "Verify" },
  { href: "/check", label: "Check" },
  { href: "/doctor", label: "Doctor" },
  { href: "/#get-started", label: "Templates" },
  { href: DOCS.readme, label: "Docs" },
] as const;

export const GET_STARTED = DOCS.quickstart;

type FooterLink = { label: string; href: string; external?: boolean };

export const FOOTER_COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Build",
    links: [
      { label: "Quickstart", href: DOCS.quickstart, external: true },
      { label: "Rust kit", href: DOCS.rust, external: true },
      { label: "Solidity kit", href: DOCS.solidity, external: true },
      { label: "CLI", href: DOCS.cli, external: true },
      { label: "MCP server", href: DOCS.mcp, external: true },
    ],
  },
  {
    title: "Tools",
    links: [
      { label: "Verify", href: "/verify" },
      { label: "Check", href: "/check" },
      { label: "Doctor", href: "/doctor" },
      { label: "Templates", href: "/#get-started" },
      { label: "Signals", href: DOCS.bot, external: true },
    ],
  },
  {
    title: "Community",
    links: [
      { label: "Telegram bot", href: BOT_URL, external: true },
      { label: "GitHub", href: REPO_URL, external: true },
    ],
  },
  {
    title: "Network",
    links: [
      { label: "Faucet", href: TESTNET.faucet, external: true },
      { label: "Explorer", href: TESTNET.explorer, external: true },
      { label: "Network reference", href: DOCS.network, external: true },
    ],
  },
];
