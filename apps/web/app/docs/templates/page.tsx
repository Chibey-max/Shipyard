import type { Metadata } from "next";
import { CodeBlock, CodeTabs } from "@/components/shipyard/code-block";
import { Callout } from "@/components/shipyard/callout";
import { Addr, Block, C, DocHeader, DocLink, H2, H3, Prose, Table } from "@/components/docs/prose";
import { LANG_LABEL, TEMPLATES, scaffoldCommand } from "@/lib/templates";

export const metadata: Metadata = { title: "Templates" };

export default function TemplatesDocs() {
  return (
    <>
      <DocHeader slug="templates" eyebrow="Build" />

      <Prose>
        <p>
          Four contracts with ME ID already wired in, each with its tests, pinned toolchains and ME testnet settings. Every one is live on testnet, and{" "}
          <C>shipyard verify</C> checks them. Browse them with a code preview on the <a href="/templates" className="docs-link">Templates page</a>.
        </p>
      </Prose>

      <H2>Start a project</H2>
      <Block>
        <CodeTabs
          npm="create-me-dapp"
          tabs={[
            { label: "Pick in a prompt", lang: "bash", code: "npx create-me-dapp my-app" },
            { label: "With flags", lang: "bash", code: "npx create-me-dapp my-dao --template poll\nnpx create-me-dapp my-club --template membership --lang rust --yes" },
            { label: "List them", lang: "bash", code: "npx create-me-dapp --list" },
          ]}
        />
      </Block>
      <Table
        head={["Option", "Meaning"]}
        rows={[
          [<C key="1">-t, --template &lt;id&gt;</C>, "membership, poll, escrow or savings-circle"],
          [<C key="2">-l, --lang &lt;language&gt;</C>, "solidity or rust"],
          [<C key="3">-n, --network testnet</C>, "The only network. mainnet is refused."],
          [<C key="4">-y, --yes</C>, "No questions; defaults for anything not given"],
          [<C key="5">--list</C>, "Print the templates"],
        ]}
      />
      <Callout kind="tip" title="From an AI agent or CI" className="mt-6">
        With no terminal, pass <C>--template</C> and <C>--lang</C>, or <C>--yes</C>. The MCP <C>scaffold_project</C> tool runs exactly that. See{" "}
        <DocLink slug="mcp" />.
      </Callout>

      <H2>The four templates</H2>
      <Table
        head={["Template", "Languages", "What it shows"]}
        rows={TEMPLATES.map((t) => [
          <C key="id">{t.id}</C>,
          t.variants.map((v) => LANG_LABEL[v.lang]).join(", "),
          t.summary,
        ])}
      />

      {TEMPLATES.map((t) => (
        <section key={t.id}>
          <H2 id={t.id}>{t.name}</H2>
          <Prose>
            <p>
              {t.summary} <span className="text-muted">({t.requirement}, ME ID level {t.minLevel} by default.)</span>
            </p>
            <ul>
              {t.howItWorks.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </Prose>
          {t.variants.map((v) => (
            <div key={v.lang}>
              <H3 id={`${t.id}-${v.lang}`}>{`${LANG_LABEL[v.lang]}`}</H3>
              <Block>
                <CodeBlock lang={v.lang === "rust" ? "rust" : "solidity"} title={v.previewFile} code={v.preview} />
              </Block>
              <Block>
                <CodeBlock lang="bash" title="Create and deploy" code={`${scaffoldCommand(t.id, v.lang)}\ncd my-app\n${v.lang === "rust" ? "cargo test" : "forge test"}\n${v.deploy}`} />
              </Block>
              <Prose>
                <p>
                  Live on testnet: <Addr value={v.live} />
                </p>
              </Prose>
            </div>
          ))}
        </section>
      ))}

      <H2>What every project gets</H2>
      <Table
        head={["", "Solidity", "Rust"]}
        rows={[
          ["Contract", "src/, with the ME ID Kit in src/me-id/", "The crate at the root, with shipyard-me-id in vendor/"],
          ["Tests", "Foundry tests against a real MeIdRegistry with three test attesters", "cargo tests with MockMeQuerier"],
          ["Toolchain", "Solidity 0.8.24 on EVM paris, forge-std and OpenZeppelin in lib/", "Rust 1.78 pinned, zeroize 1.8.1 and base64ct 1.6.0 locked"],
          ["Network", ".env.example with testnet endpoints and the registry", ".env.example with testnet endpoints and chain ID"],
        ]}
      />
      <Prose>
        <p>
          <C>forge test</C> and <C>cargo test</C> run with nothing else to install. Deploy keys stay in <C>SHIPYARD_EVM_KEY</C> or <C>SHIPYARD_MNEMONIC</C>;
          use a throwaway testnet wallet. The deploy refusals are on <DocLink slug="cli" />.
        </p>
      </Prose>
    </>
  );
}
