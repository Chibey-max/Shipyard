import type { Metadata } from "next";
import { CodeBlock, CodeTabs } from "@/components/shipyard/code-block";
import { Callout } from "@/components/shipyard/callout";
import { Block, C, CardGrid, DocHeader, DocLink, Ext, H2, LinkCard, Prose, Step, Steps } from "@/components/docs/prose";
import { TESTNET } from "@/lib/me";

export const metadata: Metadata = { title: "Quickstart" };

export default function Quickstart() {
  return (
    <>
      <DocHeader slug="quickstart" eyebrow="Start here" />

      <Prose>
        <p>
          By the end you will have a contract on ME testnet that only verified people can use. You need <strong>Node 22</strong>. For Solidity add{" "}
          <Ext href="https://book.getfoundry.sh/getting-started/installation">Foundry</Ext>; for Rust add Rust 1.78 with the <C>wasm32-unknown-unknown</C> target.
        </p>
      </Prose>

      <H2>Five steps</H2>
      <Steps>
        <Step title="Get a testnet wallet, ME ID and MEC">
          <p>
            Open the <Ext href={TESTNET.faucet}>ME faucet</Ext>. Its <strong>Testnet ME ID</strong> tab gives any address a level 1 ME ID after an email code, and the
            faucet sends testnet MEC for fees. Use a fresh wallet that holds nothing of value: you will put its key in an environment variable.
          </p>
          <Callout kind="trap" className="mt-4">
            ME Pass shows <strong>mainnet</strong>. A wallet verified in ME Pass has no ME ID on testnet until you use the faucet&apos;s Testnet ME ID tab.
          </Callout>
        </Step>

        <Step title="Install the CLI">
          <Block>
            <CodeBlock lang="bash" code={"npm i -g @shipyard-me/cli\nshipyard --version"} npm="@shipyard-me/cli" />
          </Block>
          <p className="mt-4">
            Or run any command once with <C>npx @shipyard-me/cli</C>. Do not use plain <C>npx shipyard</C>: that is someone else&apos;s package.
          </p>
          <Callout kind="trap" className="mt-4">
            <C>command not found: shipyard</C> or <C>EACCES</C> after <C>npm i -g</C> means npm&apos;s global folder is not yours or not on your PATH. Skip sudo:
            run <C>npm i -g @shipyard-me/cli --prefix ~/.local</C> and add <C>~/.local/bin</C> to PATH, or keep using <C>npx @shipyard-me/cli</C>. More on{" "}
            <DocLink slug="troubleshooting" />.
          </Callout>
        </Step>

        <Step title="Look up your ME ID">
          <Block>
            <CodeBlock lang="bash" code={"shipyard meid me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl\n# ME ID   L2 Advanced\n# Status  active\n# Level   2"} />
          </Block>
          <p className="mt-4">
            Only an <strong>active</strong> ME ID counts. The same lookup works for a <C>0x</C> address, and on the <a className="docs-link" href="/check">Check page</a>.
          </p>
        </Step>

        <Step title="Start a project from a template">
          <Block>
            <CodeTabs
              tabs={[
                { label: "Solidity", lang: "bash", code: "npx create-me-dapp my-dao --template poll\ncd my-dao\nforge test" },
                { label: "Rust", lang: "bash", code: "npx create-me-dapp my-club --template membership --lang rust --yes\ncd my-club\ncargo test" },
              ]}
            />
          </Block>
          <p className="mt-4">
            The project arrives with ME ID wired in, tests that pass, pinned toolchains and the ME testnet settings in <C>.env.example</C>. See{" "}
            <a className="docs-link" href="/docs/templates">all four templates</a>.
          </p>
        </Step>

        <Step title="Deploy to testnet">
          <Block>
            <CodeTabs
              tabs={[
                {
                  label: "Solidity",
                  lang: "bash",
                  code: `export SHIPYARD_EVM_KEY=0x...   # throwaway testnet key\nshipyard deploy --contract OneHumanOneVotePoll \\\n  --args '["0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F", "Which option?", ["yes", "no"], 1, 0]'`,
                },
                { label: "Rust", lang: "bash", code: `export SHIPYARD_MNEMONIC="..."   # throwaway testnet wallet\nshipyard deploy --args '{"min_level":"one"}'` },
              ]}
            />
          </Block>
          <p className="mt-4">
            <C>shipyard deploy</C> runs the tests first and refuses if they fail, asks you to confirm, deploys, and writes the address to <C>deployments.json</C>. It
            never deploys to mainnet.
          </p>
        </Step>
      </Steps>

      <H2>Let people in</H2>
      <Prose>
        <p>
          A CosmWasm contract reads the caller&apos;s ME ID by itself. A Solidity contract needs a proof in <C>MeIdRegistry</C> first: send people to the{" "}
          <a className="docs-link" href="/verify">Verify page</a>, which collects 2 of 3 signatures and records them for free, or do it from the terminal:
        </p>
      </Prose>
      <Block>
        <CodeBlock lang="bash" code={"SHIPYARD_EVM_KEY=0x... shipyard attest 0xYourAddress --relay\n# Proof signed by 3 of 3 signers, then recorded in MeIdRegistry by the relayer"} />
      </Block>
      <Callout kind="tip" className="mt-6">
        Link to Verify with your app&apos;s name, the level it needs and a way back:{" "}
        <C>/verify?app=My%20DAO&amp;min=1&amp;return=https://my-dao.example</C>
      </Callout>

      <H2>Next</H2>
      <CardGrid>
        <LinkCard href="/docs/concepts" title="Concepts">
          Levels, sub-accounts, the two address forms and MEC&apos;s 8 decimals.
        </LinkCard>
        <LinkCard href="/docs/troubleshooting" title="Troubleshooting">
          The ME traps that break a first app, and the fix for each.
        </LinkCard>
      </CardGrid>
    </>
  );
}
