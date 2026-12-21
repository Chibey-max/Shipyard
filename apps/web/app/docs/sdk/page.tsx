import type { Metadata } from "next";
import { CodeBlock, CodeTabs } from "@/components/shipyard/code-block";
import { Callout } from "@/components/shipyard/callout";
import { Block, C, DocHeader, DocLink, Ext, H2, H3, Prose, Table } from "@/components/docs/prose";
import { NPM, SIGNER_URLS } from "@/lib/docs";

export const metadata: Metadata = { title: "TypeScript SDK" };

const FIRST = `import { readMeId, meetsLevel, describeMeId } from "@shipyard-me/sdk";

const id = await readMeId("me1q30g...hzl");
// { address, status: "active" | "inactive" | "none", level: 2, did: "did:me:...", subAccount: "0x..." }

if (meetsLevel(id, 1)) console.log("verified person");
console.log(describeMeId(id)); // "L2 Advanced"`;

const CHAIN = `import { RestClient, TESTNET, umecToMec } from "@shipyard-me/sdk";

const hub = new RestClient(TESTNET);

const { umec } = await hub.balance("0x045e87cE89CC72AFA206741A859c13Ad7B291a19"); // me1 or 0x
console.log(umecToMec(umec), "MEC");

const tx = await hub.tx("8C4694...B4");   // Cosmos hash or EVM 0x hash
console.log(tx.ok, tx.code, tx.codespace, tx.rawLog);

const height = await hub.latestHeight();
const deposits = await hub.fixedDeposits("me1...", "NOT_EXPIRED");
const config = await hub.smartQuery("me1...contract", { config: {} });`;

const UNITS = `import { mecToUmec, umecToMec, formatMec } from "@shipyard-me/sdk";

mecToUmec("0.5");          // 50000000n  (exact, as a bigint)
mecToUmec("0.000000001");  // throws: MEC has 8 decimals, not 18
umecToMec(10000000000n);   // "100"
formatMec(87128n);         // "0.00087128 MEC"`;

const ADDR = `import { convertAddress, toEvm, toMe1, sameAccount } from "@shipyard-me/sdk";

convertAddress("me1q30g...hzl");
// { me1: "me1q30g...hzl", evm: "0x045e87cE89CC72AFA206741A859c13Ad7B291a19" }

sameAccount("me1q30g...hzl", "0x045e87cE89CC72AFA206741A859c13Ad7B291a19"); // true`;

const ATTEST = `import { AttestClient } from "@shipyard-me/sdk";

const client = new AttestClient([
${SIGNER_URLS.map((s) => `  "${s.url}",`).join("\n")}
]);

const { nonce, issuedAt } = AttestClient.session();
const { message } = await client.challenge(address, nonce, issuedAt);
const signature = await window.ethereum.request({ method: "personal_sign", params: [message, address] });

const proof = await client.attest({ address, nonce, issuedAt, minLevel: 1, proof: { type: "personal_sign", signature } });
// proof.signatures are sorted by signer, as MeIdRegistry needs; proof.failures says which signer refused and why

const { txHash } = await client.relay(proof); // the relayer pays; the user needs no MEC`;

export default function Sdk() {
  return (
    <>
      <DocHeader slug="sdk" eyebrow="Build" />

      <Prose>
        <p>
          <Ext href={NPM("@shipyard-me/sdk")}>@shipyard-me/sdk</Ext> is the TypeScript layer under the CLI, the MCP server, the Telegram bot and this website: ME
          ID reads with the error handling done right, a chain client for REST, RPC and EVM, exact MEC maths, address conversion, and a client for the three
          attesters. It runs in Node 22 and in the browser.
        </p>
      </Prose>

      <H2>Install</H2>
      <Block>
        <CodeTabs
          npm="@shipyard-me/sdk"
          tabs={[
            { label: "npm", lang: "bash", code: "npm i @shipyard-me/sdk" },
            { label: "pnpm", lang: "bash", code: "pnpm add @shipyard-me/sdk" },
            { label: "yarn", lang: "bash", code: "yarn add @shipyard-me/sdk" },
          ]}
        />
      </Block>

      <H2>Read an ME ID</H2>
      <Block>
        <CodeBlock lang="typescript" code={FIRST} highlight={[5]} />
      </Block>
      <Prose>
        <ul>
          <li>
            Only <C>status: &quot;active&quot;</C> counts. <C>meetsLevel</C> returns false for an inactive ME ID whatever its level.
          </li>
          <li>
            ME Hub&apos;s &quot;not found&quot; (<C>codespace: did, code: 111</C>) becomes <C>status: &quot;none&quot;</C>. Any other failure throws a{" "}
            <C>ShipyardError</C>, so an outage is never read as &quot;no ME ID&quot;.
          </li>
          <li>
            A linked sub-account reads as <C>none</C>, because ME answers only for main addresses. Look up the main me1 address; its <C>subAccount</C> names the
            linked 0x wallet. See <DocLink slug="concepts" />.
          </li>
        </ul>
      </Prose>

      <H2>Chain client</H2>
      <Block>
        <CodeBlock lang="typescript" code={CHAIN} />
      </Block>
      <Table
        head={["Client", "Methods"]}
        rows={[
          [<C key="1">RestClient</C>, "balance, tx, nodeInfo, latestHeight, chainParams, fixedDeposits, contractInfo, smartQuery, and query(path) limited to read-only paths"],
          [<C key="2">RpcClient</C>, "status, blockTime"],
          [<C key="3">EvmClient</C>, "chainId, balanceWei, isContract, receipt"],
        ]}
      />
      <Callout kind="tip" title="The User-Agent is set for you" className="mt-6">
        ME&apos;s testnet endpoints answer 403 to requests with no User-Agent. Every SDK request sends one, so you do not have to.
      </Callout>

      <H2>MEC and umec</H2>
      <Block>
        <CodeBlock lang="typescript" code={UNITS} />
      </Block>
      <Prose>
        <p>
          Amounts are bigints in umec. 1 MEC = 100,000,000 umec. <C>mecToUmec</C> refuses a ninth decimal instead of rounding it away.
        </p>
      </Prose>

      <H2>Addresses</H2>
      <Block>
        <CodeBlock lang="typescript" code={ADDR} />
      </Block>
      <Prose>
        <p>
          An me1 address and its 0x form are the same 20 bytes in two encodings. Convert between them; never hash one to get the other.
        </p>
      </Prose>

      <H2>Attest</H2>
      <Prose>
        <p>
          Get a 2 of 3 ME ID proof for <DocLink slug="solidity-kit">MeIdRegistry</DocLink> from a browser wallet. This is what the Verify page does.
        </p>
      </Prose>
      <Block>
        <CodeBlock lang="typescript" code={ATTEST} />
      </Block>
      <H3>Other proofs</H3>
      <Table
        head={["Wallet", "proof"]}
        rows={[
          ["MetaMask", <C key="1">{'{ type: "personal_sign", signature }'}</C>],
          ["Keplr", <C key="2">{'{ type: "keplr", signature, pubKey }'}</C>],
          ["ME Pass", <C key="3">{'{ type: "transfer" }'}</C>],
        ]}
      />
      <Prose>
        <p>
          For ME Pass, <C>challenge</C> returns a <C>transfer</C> with the address, an exact amount and a memo. The user sends it, then you call <C>attest</C>{" "}
          with <C>{'{ type: "transfer" }'}</C> until it is seen. Pass <C>subject</C> to name the 0x wallet to vouch for, and <C>main</C> when the wallet is a
          linked sub-account. Error codes are on <DocLink slug="verify" />.
        </p>
      </Prose>

      <H2>Networks</H2>
      <Table
        head={["Export", "Value"]}
        rows={[
          [<C key="1">TESTNET</C>, "chainId mechain_400-1, evmChainId 400, rest, rpc, evmRpc, explorer, faucet"],
          [<C key="2">MAINNET</C>, "Read-only. REST on port 11317, never 1317. No EVM endpoint."],
          [<C key="3">DENOM, DECIMALS</C>, "umec, 8"],
          [<C key="4">GAS_PRICE_UMEC, NETWORK_FEE_UMEC</C>, "0.02 umec per gas, and a 10000 umec fee floor"],
          [<C key="5">explorerTx, explorerAddress</C>, "Explorer links for a network"],
        ]}
      />
    </>
  );
}
