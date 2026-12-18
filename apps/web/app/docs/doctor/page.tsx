import type { Metadata } from "next";
import { CodeBlock, CodeTabs } from "@/components/shipyard/code-block";
import { Callout } from "@/components/shipyard/callout";
import { Block, C, DocHeader, DocLink, Ext, H2, H3, Prose, Table } from "@/components/docs/prose";
import { DOCTOR_API, NPM } from "@/lib/docs";

export const metadata: Metadata = { title: "Doctor" };

const RESPONSE = `{
  "state": "answered",
  "via": "rules",
  "diagnosis": {
    "known": true,
    "rule": "STARGATE_OFF",
    "title": "Stargate queries are disabled on this node",
    "cause": "The node your contract runs on predates ME's identity query, so the ME ID query cannot run there. It is not a bug in your contract.",
    "fix": ["Use an upgraded ME node (testnet beta-hub endpoints).", "..."],
    "sources": ["https://github.com/openmetaearth/me-hub/blob/main/app/keepers/wasm_me_query.go", "..."],
    "also": ["QUERY_NOT_ALLOWED"]
  },
  "facts": [{ "label": "Chain", "value": "mechain_400-1" }, { "label": "Latest block", "value": "5,911,022" }],
  "steps": [{ "label": "Rules checked", "status": "done", "note": "matched STARGATE_OFF" }]
}`;

const RULES: [string, string][] = [
  ["MAINNET_PORT", "Mainnet REST on port 1317 instead of 11317"],
  ["DECIMALS", "MEC amounts with 6 or 18 decimals"],
  ["KEY_PATH", "The wrong HD key path for me1 accounts"],
  ["PREFIX", "A bech32 prefix other than me"],
  ["CHAIN_ID", "A chain ID other than mechain_400-1 or EVM 400"],
  ["HTTP_RPC", "An http:// ME endpoint in an HTTPS web app"],
  ["STARGATE_OFF", "\"Stargate queries are disabled\""],
  ["QUERY_NOT_ALLOWED", "A contract query outside ME's three allowed paths"],
  ["DID_NOT_FOUND", "did code 111 treated as a failure instead of \"no ME ID\""],
  ["DID_INACTIVE", "An inactive ME ID treated as verified"],
  ["RUST_EDITION", "zeroize or base64ct too new for Rust 1.78"],
  ["SIGNEXT", "Wasm with sign-extension opcodes"],
  ["CRATE_NAMES", "Crate names that do not exist"],
  ["EVM_TARGET", "Solidity compiled for Shanghai or later (PUSH0)"],
  ["GAS_PRICE", "A fee below 0.02 umec per gas"],
  ["FAUCET", "A testnet account without MEC"],
  ["SOLIDITY_ME_ID", "Solidity trying to read ME ID directly"],
  ["ADDRESS_CONVERT", "Hashing to convert between me1 and 0x"],
  ["NO_TEST_ME_ID", "A test wallet without an ME ID"],
  ["FLOAT_OPS", "Wasm with float instructions, which ME rejects"],
  ["BOND_NOT_SCT", "A fixed deposit not made with MsgDoFixedDepositForSctPrompt (staking 1115)"],
];

export default function DoctorDocs() {
  return (
    <>
      <DocHeader slug="doctor" eyebrow="Tools" />

      <Prose>
        <p>
          Paste an ME error, a failed transaction hash or a project folder, and Doctor gives the cause, the fix and the sources it read. When it is not sure, it
          says so instead of guessing. Try it on the <a href="/doctor" className="docs-link">Doctor page</a>.
        </p>
      </Prose>

      <H2>Use it</H2>
      <Block>
        <CodeTabs
          tabs={[
            {
              label: "CLI",
              lang: "bash",
              code: `shipyard doctor                                   # scan this project for ME traps
shipyard doctor "Stargate queries are disabled"   # an error
shipyard doctor --tx 766EFD5F...F49B              # a failed transaction
shipyard doctor --offline                         # rules only`,
            },
            {
              label: "TypeScript",
              lang: "typescript",
              code: `import { diagnoseError, scanProject, diagnose } from "@shipyard-me/doctor";

diagnoseError("Unsupported query type: 'Stargate queries are disabled'");
// { known: true, rule: "STARGATE_OFF", cause, fix: [...], sources: [...], evidence: [...], also: [...] }

scanProject("./my-app");   // findings with file and line for every trap in the project
diagnose({ error, path }); // the error first, then the project`,
            },
            {
              label: "HTTP",
              lang: "bash",
              code: `curl -s ${DOCTOR_API}/diagnose \\
  -H 'content-type: application/json' \\
  -d '{"error":"Unsupported query type: Stargate queries are disabled"}'`,
            },
            { label: "MCP", lang: "bash", code: "Ask your agent: \"Use shipyard doctor on this error: ...\"" },
          ]}
        />
      </Block>
      <Prose>
        <p>
          The rules engine is <Ext href={NPM("@shipyard-me/doctor")}>@shipyard-me/doctor</Ext>. The CLI, the <DocLink slug="mcp">MCP</DocLink>{" "}
          <C>doctor</C> tool, the Telegram bot&apos;s <C>/doctor</C> and the website all give the same answer.
        </p>
      </Prose>

      <H2>How it answers</H2>
      <Prose>
        <ol>
          <li>
            <strong>Rules first.</strong> 21 rules answer known ME traps at once, offline, at no cost. A transaction hash is read from ME testnet and its log is
            checked against the rules.
          </li>
          <li>
            <strong>Search.</strong> An error no rule knows is searched in an index of ME&apos;s own code and docs, the upstream code ME runs at the versions it
            pins (Cosmos SDK 0.47, wasmd 0.43, CosmWasm 1.5, go-ethereum 1.10.26, OpenZeppelin), and Shipyard&apos;s casebook of verified fixes.
          </li>
          <li>
            <strong>Not sure beats wrong.</strong> If the best passages share too little with the error, Doctor answers &quot;unknown&quot;.
          </li>
          <li>
            <strong>Cited answer.</strong> Otherwise an AI model gets the error, live chain facts and the passages, and must explain the cause from them.
          </li>
          <li>
            <strong>Checked before it is shown.</strong> An answer that cites nothing is dropped. A fix step naming a command that does not exist, or a URL that is
            not in the sources, is removed. Each source is a GitHub link to the exact lines.
          </li>
        </ol>
      </Prose>

      <H2>The API</H2>
      <H3>POST /diagnose</H3>
      <Prose>
        <p>
          Body <C>{'{ mode?: "error" | "tx" | "code", error?, tx?, code?, source? }'}</C>. <C>GET /health</C> returns the index size, build time and whether the
          AI layer is on.
        </p>
      </Prose>
      <Block>
        <CodeBlock lang="json" title="Response (trimmed)" code={RESPONSE} />
      </Block>
      <Table
        head={["state", "Meaning"]}
        rows={[
          [<C key="1">answered</C>, "A rule or a cited answer. via says which: rules, or search and AI."],
          [<C key="2">unknown</C>, "Doctor is not sure. Nothing is guessed."],
          [<C key="3">busy</C>, "HTTP 429. Over the free-tier limit; try again shortly."],
        ]}
      />
      <Callout kind="tip" title="Limits" className="mt-6">
        10 requests a minute per IP. Rule answers and repeated errors are free and cached for 7 days. Logs keep the outcome of each request, never the error or code
        you pasted.
      </Callout>

      <H2>Rules</H2>
      <Table head={["Rule", "Detects"]} rows={RULES.map(([id, what]) => [<C key={id}>{id}</C>, what])} />
      <Prose>
        <p>
          When one error matches several rules, the most specific wins and the rest are listed in <C>also</C>. A project scan reads config, lockfiles,{" "}
          <C>.env</C> and source, and skips <C>node_modules</C>, <C>target</C>, <C>out</C> and <C>lib</C>.
        </p>
      </Prose>

      <H2>Score</H2>
      <Prose>
        <p>
          On a test set of 30 ME errors, the rules alone get <strong>30 correct, 0 unknown, 0 wrong</strong>. Reproduce it from the repo with{" "}
          <C>pnpm --filter @shipyard-me/doctor eval</C>. The cases were written alongside the rules, so treat it as an upper bound. Every common trap is also on{" "}
          <DocLink slug="troubleshooting" />.
        </p>
      </Prose>
    </>
  );
}
