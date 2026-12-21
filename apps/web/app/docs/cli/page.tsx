import type { Metadata } from "next";
import { CodeBlock, CodeTabs } from "@/components/shipyard/code-block";
import { Callout } from "@/components/shipyard/callout";
import { Block, C, DocHeader, DocLink, Ext, H2, H3, Prose, Table } from "@/components/docs/prose";
import { NPM } from "@/lib/docs";

export const metadata: Metadata = { title: "CLI reference" };

const READS = `$ shipyard meid me1q30g...hzl
ME ID   L2 Advanced
Status  active
Level   2
me1     me1q30g...hzl
0x      0x045e87cE89CC72AFA206741A859c13Ad7B291a19

$ shipyard balance me1q30g...hzl
100 MEC  (10000000000 umec)

$ shipyard convert me1q30g...hzl
0x045e87cE89CC72AFA206741A859c13Ad7B291a19

$ shipyard tx 8C4694...B4`;

export default function CliDocs() {
  return (
    <>
      <DocHeader slug="cli" eyebrow="Tools" />

      <Prose>
        <p>
          <Ext href={NPM("@shipyard-me/cli")}>@shipyard-me/cli</Ext> gives you the <C>shipyard</C> command: ME chain reads, build, test and a testnet-only deploy,
          ME ID proofs, Doctor, and a check of every claim Shipyard makes.
        </p>
      </Prose>

      <H2>Install</H2>
      <Block>
        <CodeTabs
          npm="@shipyard-me/cli"
          tabs={[
            { label: "Global", lang: "bash", code: "npm i -g @shipyard-me/cli\nshipyard --version" },
            { label: "No install", lang: "bash", code: "npx @shipyard-me/cli meid me1..." },
            { label: "pnpm", lang: "bash", code: "pnpm add -g @shipyard-me/cli" },
          ]}
        />
      </Block>
      <Callout kind="trap" title="Use the scoped name" className="mt-6">
        The package is <C>@shipyard-me/cli</C>. A bare <C>npx shipyard</C> runs someone else&apos;s package. Once installed globally, the command is{" "}
        <C>shipyard</C>.
      </Callout>

      <H2>Commands</H2>
      <Table
        head={["Command", "What it does"]}
        rows={[
          [<C key="a">shipyard meid &lt;address&gt;</C>, "ME ID level and status. Only an active ME ID counts. Takes me1 or 0x."],
          [<C key="b">shipyard balance &lt;address&gt;</C>, "Balance in MEC (8 decimals)."],
          [<C key="c">shipyard tx &lt;hash&gt;</C>, "Result, gas and explorer link. Cosmos or EVM hash. Exits 1 on a failed transaction."],
          [<C key="d">shipyard convert &lt;address&gt;</C>, "me1 to 0x and back. The same 20 bytes."],
          [<C key="e">shipyard compile</C>, "forge build, or the wasm build with wasm-opt -Oz --signext-lowering into artifacts/. Warns over 800 KB."],
          [<C key="f">shipyard test</C>, "forge test or cargo test."],
          [<C key="g">shipyard deploy</C>, "Testnet only. Runs tests, compiles, asks, deploys, appends to deployments.json."],
          [<C key="h">shipyard attest &lt;address&gt;</C>, "A 2 of 3 ME ID proof for MeIdRegistry, optionally relayed."],
          [<C key="i">shipyard verify</C>, "Re-checks every deployment, proof and template Shipyard cites, on ME testnet."],
          [<C key="j">shipyard doctor</C>, "ME traps in a project, or the cause and fix of an error or failed transaction."],
          [<C key="k">shipyard config</C>, "Defaults for network, signers, relayer, botUrl, doctorUrl and color."],
          [<C key="l">shipyard login --telegram</C>, "Pair with the Telegram bot. Then notify and announce."],
        ]}
      />
      <Prose>
        <p>
          Add <C>--json</C> to any command for machine output. <C>--network mainnet</C> works for reads only. <C>shipyard help &lt;command&gt;</C> explains each
          one.
        </p>
      </Prose>

      <H2>Read the chain</H2>
      <Block>
        <CodeBlock lang="bash" code={READS} />
      </Block>
      <Prose>
        <p>
          A linked 0x sub-account reads as no ME ID, because ME answers only for main addresses. Look up its main me1 address. See <DocLink slug="concepts" />.
        </p>
      </Prose>

      <H2>Build, test, deploy</H2>
      <Block>
        <CodeTabs
          tabs={[
            {
              label: "Solidity",
              lang: "bash",
              code: `export SHIPYARD_EVM_KEY=0x...   # a throwaway testnet key
shipyard compile
shipyard test
shipyard deploy --contract OneHumanOneVotePoll --args '["0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F", "Which option?", ["yes", "no"], 1, 0]'`,
            },
            {
              label: "Rust",
              lang: "bash",
              code: `export SHIPYARD_MNEMONIC="..."   # a throwaway testnet wallet
shipyard compile
shipyard test
shipyard deploy --args '{"min_level":"one"}'`,
            },
          ]}
        />
      </Block>
      <Prose>
        <p>
          <C>shipyard deploy [--contract &lt;name&gt;] [--args &lt;json&gt;] [--label &lt;text&gt;] [--yes]</C>. It asks before sending unless you pass{" "}
          <C>--yes</C>. Each refusal has a code in <C>--json</C> output:
        </p>
      </Prose>
      <Table
        head={["Code", "When"]}
        rows={[
          [<C key="1">REFUSED_MAINNET</C>, "--network mainnet. Shipyard never deploys to mainnet."],
          [<C key="2">REFUSED_TESTS_FAILED</C>, "The project's tests fail. Nothing is compiled or sent."],
          [<C key="3">REFUSED_NO_CONFIRM</C>, "No terminal to ask and no --yes."],
          [<C key="4">REFUSED_CHAIN</C>, "The RPC is not ME testnet (EVM chain 400, Cosmos mechain_400-1)."],
        ]}
      />

      <H2>Attest</H2>
      <Block>
        <CodeBlock lang="bash" code={"SHIPYARD_EVM_KEY=0x... shipyard attest 0xYourAddress --min-level 1 --relay"} />
      </Block>
      <Table
        head={["Flag", "Meaning"]}
        rows={[
          [<C key="1">--min-level n</C>, "The level to prove. Default 1."],
          [<C key="2">--relay</C>, "Submit the proof to MeIdRegistry. The relayer pays the gas."],
          [<C key="3">--transfer</C>, "Prove the wallet with a tiny MEC transfer (ME Pass). Prints the amount and memo, then waits up to 10 minutes."],
          [<C key="4">--subject 0x..</C>, "The EVM account to vouch for, when the wallet that proves ownership is me1."],
          [<C key="5">--main me1..</C>, "The main account, when the address is a linked sub-account."],
        ]}
      />
      <Prose>
        <ul>
          <li>
            A 0x address signs with <C>personal_sign</C> using <C>SHIPYARD_EVM_KEY</C>.
          </li>
          <li>
            An me1 address signs with ADR-36 using <C>SHIPYARD_MNEMONIC</C>. Pass <C>--subject</C> to name the 0x wallet the proof is for.
          </li>
          <li>
            It asks Shipyard&apos;s three live attesters. Set <C>SHIPYARD_SIGNERS</C> (three URLs, comma separated) only to use your own.
          </li>
        </ul>
      </Prose>

      <H2>Verify</H2>
      <Block>
        <CodeTabs
          tabs={[
            { label: "Live", lang: "bash", code: "npx @shipyard-me/cli verify" },
            { label: "Offline", lang: "bash", code: "npx @shipyard-me/cli verify --offline" },
          ]}
        />
      </Block>
      <Prose>
        <p>
          Reads every contract address, transaction hash and expected answer Shipyard cites from ME testnet and compares them: from the registry&apos;s 2 of 3
          threshold to a refused second vote and the Rust kit&apos;s sub-account check. Any mismatch exits 1. <C>--offline</C> checks the same claims against the
          snapshot shipped in the package. <C>--save</C> writes a fresh snapshot after a live run that fully passes.
        </p>
      </Prose>

      <H2>Doctor</H2>
      <Block>
        <CodeBlock
          lang="bash"
          code={`shipyard doctor                                   # scan this project for ME traps
shipyard doctor "Stargate queries are disabled"   # cause, fix, evidence, sources
shipyard doctor --tx 766EFD5F...F49B              # why a transaction failed
shipyard doctor --offline                         # rules only, no network`}
        />
      </Block>
      <Prose>
        <p>
          When any other command fails in a terminal, the CLI offers to ask Doctor about the error. More on <DocLink slug="doctor" />.
        </p>
      </Prose>

      <H2>Telegram</H2>
      <Block>
        <CodeBlock
          lang="bash"
          code={`shipyard login --telegram                         # shows a code: send /link <code> to the bot
shipyard notify "deploy finished"                 # message yourself
shipyard announce --group my-dao "v2 is live"     # post to a group that ran /allow
shipyard logout --telegram`}
        />
      </Block>
      <Callout kind="warning" title="Needs CLI 0.1.7" className="mt-6">
        <C>login</C>, <C>notify</C> and <C>announce</C> ship in CLI 0.1.7. Check yours with <C>shipyard --version</C>. After login, deploy, test and attest also report to your chat. See <DocLink slug="telegram" />.
      </Callout>

      <H2>Config</H2>
      <Block>
        <CodeBlock
          lang="bash"
          code={`shipyard config                       # every setting and where it comes from
shipyard config set doctorUrl https://doctor.example
shipyard config set botUrl https://my-bot.example
shipyard config path`}
        />
      </Block>
      <Prose>
        <p>
          The file lives at <C>~/.config/shipyard/config.json</C> (<C>%APPDATA%\shipyard\config.json</C> on Windows, or <C>SHIPYARD_CONFIG</C>). Flags beat
          environment variables, which beat the file. Keys and mnemonics are never stored there.
        </p>
      </Prose>
      <H3>Environment</H3>
      <Table
        head={["Variable", "Used by"]}
        rows={[
          [<C key="1">SHIPYARD_EVM_KEY</C>, "deploy (Solidity), attest for a 0x wallet"],
          [<C key="2">SHIPYARD_MNEMONIC</C>, "deploy (CosmWasm), attest for an me1 wallet"],
          [<C key="3">SHIPYARD_SIGNERS, SHIPYARD_RELAYER</C>, "attest, to use your own attesters"],
          [<C key="4">SHIPYARD_DOCTOR_URL, SHIPYARD_BOT_URL</C>, "doctor and the Telegram commands, to use your own services"],
          [<C key="6">SHIPYARD_NETWORK</C>, "testnet (default) or mainnet, which is read-only"],
          [<C key="5">NO_COLOR, FORCE_COLOR</C>, "Colour off or on"],
        ]}
      />
    </>
  );
}
