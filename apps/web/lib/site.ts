import { TESTNET } from "./me";

export const REPO_URL = "https://github.com/Chibey-max/Shipyard";

/** Global nav, in the brief's order. Connect wallet is never here: it lives on Verify and the demo. */
export const NAV_LINKS = [
  { href: "/verify", label: "Verify" },
  { href: "/check", label: "Check" },
  { href: "/doctor", label: "Doctor" },
  { href: "/templates", label: "Templates" },
  { href: "/docs", label: "Docs" },
] as const;

export const GET_STARTED = "/docs/quickstart";

type FooterLink = { label: string; href: string; external?: boolean };

export const FOOTER_COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Build",
    links: [
      { label: "Quickstart", href: "/docs/quickstart" },
      { label: "Rust kit", href: "/docs/rust-kit" },
      { label: "Solidity kit", href: "/docs/solidity-kit" },
      { label: "CLI", href: "/docs/cli" },
      { label: "MCP server", href: "/docs/mcp" },
    ],
  },
  {
    title: "Tools",
    links: [
      { label: "Verify", href: "/verify" },
      { label: "Check", href: "/check" },
      { label: "Doctor", href: "/doctor" },
      { label: "Templates", href: "/templates" },
      { label: "Signals", href: "/signals" },
    ],
  },
  {
    title: "Community",
    links: [
      // The bot username and the X handle are still to confirm (design brief, Names to confirm).
      { label: "Telegram bot", href: "/docs/telegram" },
      { label: "GitHub", href: REPO_URL, external: true },
    ],
  },
  {
    title: "Network",
    links: [
      { label: "Faucet", href: TESTNET.faucet, external: true },
      { label: "Explorer", href: TESTNET.explorer, external: true },
      { label: "Network reference", href: "/docs/network" },
    ],
  },
];
