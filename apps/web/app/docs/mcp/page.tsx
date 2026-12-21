import type { Metadata } from "next";
import { CodeBlock, CodeTabs } from "@/components/shipyard/code-block";
import { Callout } from "@/components/shipyard/callout";
import { Block, C, DocHeader, DocLink, Ext, H2, H3, Prose, Table } from "@/components/docs/prose";
import { NPM } from "@/lib/docs";

export const metadata: Metadata = { title: "MCP server" };

const JSON_CFG = `{
  "mcpServers": {
    "shipyard": {
      "command": "npx",
      "args": ["-y", "shipyard-mcp"]
    }
  }
}`;

const VSCODE = `{
  "servers": {
    "shipyard": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "shipyard-mcp"]
    }
  }
}`;

const WITH_ENV = `{
  "mcpServers": {
    "shipyard": {
      "command": "npx",
      "args": ["-y", "shipyard-mcp"],
      "env": {
        "SHIPYARD_EVM_KEY": "0x... a throwaway testnet key",
        "SHIPYARD_MNEMONIC": "... a throwaway testnet wallet"
      }
    }
  }
}`;

export default function McpDocs() {
  return (
    <>
      <DocHeader slug="mcp" eyebrow="Tools" />

      <Prose>
        <p>
          <Ext href={NPM("shipyard-mcp")}>shipyard-mcp</Ext> lets Claude Code, Cursor, VS Code and any other MCP client build on ME testnet: look up ME IDs, scaffold
          a template, run its tests, deploy with your approval, get a proof, and ask Doctor. Every tool runs the same code as the <DocLink slug="cli">CLI</DocLink>.
        </p>
      </Prose>

      <H2>Set it up</H2>
      <Block>
        <CodeTabs
          npm="shipyard-mcp"
          tabs={[
            { label: "Claude Code", lang: "bash", code: "claude mcp add shipyard -- npx -y shipyard-mcp" },
            { label: "Cursor", lang: "json", title: ".cursor/mcp.json", code: JSON_CFG },
            { label: "VS Code", lang: "json", title: ".vscode/mcp.json", code: VSCODE },
            { label: "Windsurf", lang: "json", title: "~/.codeium/windsurf/mcp_config.json", code: JSON_CFG },
            { label: "Claude Desktop", lang: "json", title: "claude_desktop_config.json", code: JSON_CFG },
          ]}
        />
      </Block>
      <Prose>
        <ul>
          <li>
            Cursor: put the file in your project as <C>.cursor/mcp.json</C>, or in <C>~/.cursor/mcp.json</C> for every project. Then open Settings, MCP, and check
            that shipyard shows its 12 tools.
          </li>
          <li>
            Claude Code: run <C>claude mcp list</C> to check it connected. Add <C>--scope project</C> to share it with your team through <C>.mcp.json</C>.
          </li>
          <li>Any other client: run <C>npx -y shipyard-mcp</C> over stdio.</li>
        </ul>
      </Prose>
      <Callout kind="trap" title="The package is shipyard-mcp" className="mt-6">
        Not <C>@shipyard-me/mcp</C>, which does not exist. It needs Node 22.
      </Callout>

      <H2>Keys and settings</H2>
      <Prose>
        <p>Reads, scaffolding, tests and Doctor need nothing. Deploying and attesting need a key, set in the client&apos;s env block:</p>
      </Prose>
      <Block>
        <CodeBlock lang="json" title="Cursor, with keys" code={WITH_ENV} />
      </Block>
      <Table
        head={["Variable", "Used by"]}
        rows={[
          [<C key="1">SHIPYARD_EVM_KEY</C>, "deploy (Solidity) and attest for a 0x wallet. Use a throwaway testnet key."],
          [<C key="2">SHIPYARD_MNEMONIC</C>, "deploy (CosmWasm) and attest for an me1 wallet. Testnet only."],
          [<C key="3">SHIPYARD_SIGNERS</C>, "attest: your own three attester URLs. Default: Shipyard's live three."],
          [<C key="4">SHIPYARD_RELAYER</C>, "attest with relay: true. Default: the first signer."],
          [<C key="5">SHIPYARD_DOCTOR_URL</C>, "doctor, for errors no rule knows. off keeps Doctor offline."],
          [<C key="6">SHIPYARD_NETWORK</C>, "Default network for reads: testnet."],
        ]}
      />
      <Callout kind="warning" title="Never a funded key" className="mt-6">
        The key sits in a config file on your machine. Make a fresh wallet, fund it from the faucet, and keep nothing else in it.
      </Callout>

      <H2>Tools</H2>
      <Table
        head={["Tool", "What it does"]}
        rows={[
          [<C key="1">me_id_lookup</C>, "Level, status, DID, DID hash and linked sub-account for an me1 or 0x address"],
          [<C key="2">get_balance</C>, "Balance in MEC (8 decimals)"],
          [<C key="3">get_tx</C>, "Transaction result and explorer link"],
          [<C key="4">chain_query</C>, "GET an allow-listed, read-only ME Hub REST path"],
          [<C key="5">convert_address</C>, "me1 to 0x and back"],
          [<C key="6">list_templates</C>, "The four tested templates"],
          [<C key="7">scaffold_project</C>, "Runs create-me-dapp with the template, language and name"],
          [<C key="8">compile</C>, "forge build, or the wasm build with wasm-opt --signext-lowering"],
          [<C key="9">run_tests</C>, "forge test or cargo test"],
          [<C key="10">deploy</C>, "Testnet only. Refuses mainnet and failing tests, and needs confirm: true"],
          [<C key="11">attest</C>, "A 2 of 3 ME ID proof, by wallet signature or a tiny MEC transfer"],
          [<C key="12">doctor</C>, "Cause, fix, evidence and sources for an ME error or a project folder"],
        ]}
      />
      <Prose>
        <p>
          Resources: <C>shipyard://network</C> (chain IDs, endpoints, decimals, fees) and <C>shipyard://traps</C>.
        </p>
      </Prose>

      <H2>Safety</H2>
      <Prose>
        <ul>
          <li>
            <C>deploy</C> never runs on mainnet and never runs when the project&apos;s tests fail.
          </li>
          <li>
            Without <C>confirm: true</C> it stops after the tests and the build and tells the agent to ask you. The server tells the agent to set it only after you
            approve that exact deploy.
          </li>
        </ul>
      </Prose>

      <H2>Try it</H2>
      <Block>
        <CodeBlock
          lang="bash"
          title="Prompt"
          code={`Use shipyard to scaffold the one-human-one-vote poll, run its tests,
and deploy it to ME testnet. Ask me before deploying.`}
        />
      </Block>
      <H3>What happens</H3>
      <Prose>
        <ol>
          <li>
            <C>scaffold_project</C> writes the poll with its tests and the registry address.
          </li>
          <li>
            <C>run_tests</C> runs <C>forge test</C>.
          </li>
          <li>
            <C>deploy</C> builds, then stops and the agent asks you. You say yes, and it deploys with <C>confirm: true</C> and returns the address and explorer link.
          </li>
          <li>
            If anything fails, the result ends with a suggested <C>doctor</C> call.
          </li>
        </ol>
      </Prose>
      <Prose>
        <p>
          An <C>attest</C> by transfer returns <C>pending</C> with the amount, memo and a <C>session</C>. The agent shows those to you, then calls <C>attest</C>{" "}
          again with the same <C>session</C> once you have sent it.
        </p>
      </Prose>
    </>
  );
}
