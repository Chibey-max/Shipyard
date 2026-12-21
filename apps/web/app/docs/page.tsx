import type { Metadata } from "next";
import { CodeTabs } from "@/components/shipyard/code-block";
import { Callout } from "@/components/shipyard/callout";
import { Block, C, CardGrid, DocHeader, Ext, H2, LinkCard, Prose, Table } from "@/components/docs/prose";
import { CRATE, NPM } from "@/lib/docs";
import { NpmCount } from "@/components/shipyard/npm-mark";
import type { NpmPackage } from "@/lib/npm";

export const metadata: Metadata = { title: "Overview" };

const PACKAGES: [string, string, string, string][] = [
  ["shipyard-me-id", "crate", CRATE, "ME ID, fixed deposits and regions inside CosmWasm contracts"],
  ["@shipyard-me/contracts", "npm", NPM("@shipyard-me/contracts"), "MeIdRegistry, MeIdGated and the Solidity templates"],
  ["@shipyard-me/sdk", "npm", NPM("@shipyard-me/sdk"), "TypeScript chain client, ME ID reads, MEC units, attest client"],
  ["@shipyard-me/cli", "npm", NPM("@shipyard-me/cli"), "The shipyard command: read, build, deploy, attest, Doctor, verify"],
  ["create-me-dapp", "npm", NPM("create-me-dapp"), "Starts a project from a tested template"],
  ["shipyard-mcp", "npm", NPM("shipyard-mcp"), "MCP server: Shipyard's tools for Claude Code, Cursor and other agents"],
  ["@shipyard-me/doctor", "npm", NPM("@shipyard-me/doctor"), "21 rules that explain ME errors, offline"],
];

export default function DocsHome() {
  return (
    <>
      <DocHeader slug="" eyebrow="Start here" />

      <Prose>
        <p>
          Shipyard is the developer toolkit for ME Network. It lets a contract check that a wallet belongs to a real, verified person (an <strong>ME ID</strong>), in
          one line of Rust or Solidity, and gives developers and AI agents the tools to build, test, deploy and debug on ME testnet without falling into ME&apos;s traps.
        </p>
        <p>Everything on this site runs on ME testnet with testnet MEC. Nothing here touches mainnet funds.</p>
      </Prose>

      <H2>Pick your path</H2>
      <CardGrid>
        <LinkCard href="/docs/quickstart" kicker="5 minutes" title="Quickstart">
          Scaffold a project, look up an ME ID and deploy a gated contract to testnet.
        </LinkCard>
        <LinkCard href="/docs/rust-kit" kicker="CosmWasm" title="ME ID Kit for Rust">
          <C>require_me_id</C> in a CosmWasm contract, plus bonds and regions.
        </LinkCard>
        <LinkCard href="/docs/solidity-kit" kicker="EVM" title="ME ID Kit for Solidity">
          The first way a Solidity contract can use ME ID: one modifier, 2 of 3 signed proofs.
        </LinkCard>
        <LinkCard href="/docs/mcp" kicker="AI agents" title="MCP server">
          One line in Claude Code or Cursor and your agent can build on ME.
        </LinkCard>
      </CardGrid>

      <H2>Packages</H2>
      <Prose>
        <p>Every package is published and versioned. Install only what you use.</p>
      </Prose>
      <Table
        head={["Package", "Where", "What it is"]}
        rows={PACKAGES.map(([name, where, href, what]) => [
          <span key={name}>
            <Ext href={href}>{name}</Ext>
            {where === "npm" && <NpmCount pkg={name as NpmPackage} />}
          </span>,
          where,
          what,
        ])}
      />

      <H2>Install</H2>
      <Block>
        <CodeTabs
          tabs={[
            { label: "Rust", lang: "toml", title: "Cargo.toml", code: '[dependencies]\nshipyard-me-id = "0.1"' },
            { label: "Solidity", lang: "bash", code: "npm i @shipyard-me/contracts", npm: "@shipyard-me/contracts" },
            { label: "TypeScript", lang: "bash", code: "npm i @shipyard-me/sdk", npm: "@shipyard-me/sdk" },
            { label: "CLI", lang: "bash", code: "npm i -g @shipyard-me/cli     # gives you the shipyard command\nshipyard --version", npm: "@shipyard-me/cli" },
            { label: "MCP", lang: "bash", code: "claude mcp add shipyard -- npx shipyard-mcp", npm: "shipyard-mcp" },
          ]}
        />
      </Block>
      <Callout kind="trap" title="Use the scoped CLI name" className="mt-6">
        <C>npx shipyard</C> without the scope installs an unrelated package. Use <C>npx @shipyard-me/cli</C>, or install <C>@shipyard-me/cli</C> globally.
      </Callout>

      <H2>How the parts fit</H2>
      <Prose>
        <ul>
          <li>
            <strong>CosmWasm contracts</strong> read ME ID straight from ME Hub with the Rust kit.
          </li>
          <li>
            <strong>Solidity contracts</strong> cannot see ME Hub, so three independent signers read the ME ID and sign a statement. <C>MeIdRegistry</C> stores it once 2 of 3
            agree, and your contract gates on it with <C>onlyMeId</C>. The <a className="docs-link" href="/verify">Verify page</a> gets a wallet that proof.
          </li>
          <li>
            <strong>The SDK</strong> powers the CLI, the MCP server, the Telegram bot and this website, so they all agree on addresses, units and ME ID rules.
          </li>
          <li>
            <strong>Doctor</strong> explains ME errors in the terminal, in your agent, in Telegram and on the <a className="docs-link" href="/doctor">Doctor page</a>.
          </li>
        </ul>
      </Prose>

      <H2>Check that it is all real</H2>
      <Prose>
        <p>One command re-reads every contract, transaction and proof Shipyard cites, live on ME testnet:</p>
      </Prose>
      <Block>
        <CodeTabs
          tabs={[
            { label: "Live", lang: "bash", code: "npx @shipyard-me/cli verify            # 59 claims against ME testnet" },
            { label: "Offline", lang: "bash", code: "npx @shipyard-me/cli verify --offline  # the same claims against the saved snapshot" },
          ]}
        />
      </Block>
    </>
  );
}
