import type { Metadata } from "next";
import { CodeTabs } from "@/components/shipyard/code-block";
import { Callout } from "@/components/shipyard/callout";
import { Addr, Block, C, DocHeader, DocLink, Ext, H2, Prose, Table } from "@/components/docs/prose";
import { DEPLOYED, DOCTOR_API, SIGNER_URLS, BOT_LINK } from "@/lib/docs";
import { TESTNET } from "@/lib/me";

export const metadata: Metadata = { title: "Network reference" };

const METAMASK = `await window.ethereum.request({
  method: "wallet_addEthereumChain",
  params: [{
    chainId: "0x190",                       // 400
    chainName: "ME testnet",
    nativeCurrency: { name: "MEC", symbol: "MEC", decimals: 18 }, // the EVM side counts in wei
    rpcUrls: ["${TESTNET.evmRpc}"],
    blockExplorerUrls: ["${TESTNET.explorer}"],
  }],
});`;

export default function NetworkDocs() {
  return (
    <>
      <DocHeader slug="network" eyebrow="Reference" />

      <Prose>
        <p>Every value Shipyard uses for ME Network, in one place. Everything Shipyard runs is on testnet.</p>
      </Prose>

      <H2>Testnet</H2>
      <Table
        head={["", "Value"]}
        rows={[
          ["Cosmos chain ID", <C key="1">{TESTNET.chainId}</C>],
          ["EVM chain ID", <C key="2">400 (0x190)</C>],
          ["REST (ME Hub)", <C key="3">{TESTNET.rest}</C>],
          ["CometBFT RPC", <C key="4">{TESTNET.rpc}</C>],
          ["EVM JSON-RPC", <C key="5">{TESTNET.evmRpc}</C>],
          ["Explorer", <Ext key="6" href={TESTNET.explorer}>{TESTNET.explorer.replace("https://", "")}</Ext>],
          ["Faucet (MEC and a testnet ME ID)", <Ext key="7" href={TESTNET.faucet}>{TESTNET.faucet.replace("https://", "")}</Ext>],
          ["Address prefix", <C key="8">me</C>],
        ]}
      />
      <Callout kind="trap" title="Send a User-Agent" className="mt-6">
        The testnet endpoints answer 403 to requests without a User-Agent header. Browsers send one; set it yourself in scripts and servers. The SDK and CLI do.
      </Callout>

      <H2>MEC</H2>
      <Table
        head={["", "Value"]}
        rows={[
          ["Denom", <C key="1">umec</C>],
          ["Decimals", "8. 1 MEC = 100,000,000 umec. Not 6, not 18."],
          ["Gas price", "0.02 umec per gas"],
          ["Fee floor", "10,000 umec per transaction"],
        ]}
      />
      <Prose>
        <p>
          On the EVM side, balances and <C>msg.value</C> are in wei with 18 decimals, as on any EVM chain. Cosmos messages, contracts and the CLI use umec. See{" "}
          <DocLink slug="concepts" />.
        </p>
      </Prose>

      <H2>Add ME testnet to MetaMask</H2>
      <Block>
        <CodeTabs tabs={[{ label: "JavaScript", lang: "typescript", code: METAMASK }]} />
      </Block>

      <H2>Mainnet</H2>
      <Prose>
        <p>
          Read-only in Shipyard. The chain ID is <C>me-chain</C> and ME Hub&apos;s REST is on port <C>11317</C>: port 1317 on the same host answers for an old
          chain. Shipyard never deploys or attests on mainnet.
        </p>
      </Prose>

      <H2>Shipyard on testnet</H2>
      <Table
        head={["What", "Address"]}
        rows={[
          ["MeIdRegistry (2 of 3)", <Addr key="1" value={DEPLOYED.registry} />],
          ["OneHumanOneVotePoll (TPL-02)", <Addr key="2" value={DEPLOYED.poll} />],
          ["MeIdMembership, Solidity (TPL-01)", <Addr key="3" value={DEPLOYED.solMembership} />],
          ["me-gated-membership, Rust (TPL-01)", <Addr key="4" value={DEPLOYED.cwMembership} />],
          ["me-escrow (TPL-03)", <Addr key="5" value={DEPLOYED.escrow} />],
          ["me-savings-circle (TPL-04)", <Addr key="6" value={DEPLOYED.circle} />],
          ["me-id-example (every Rust kit call)", <Addr key="7" value={DEPLOYED.example} />],
        ]}
      />

      <H2>Services</H2>
      <Table
        head={["Service", "URL"]}
        rows={[
          ...SIGNER_URLS.map((s) => [s.name, <Ext key={s.url} href={`${s.url}/health`}>{s.url.replace("https://", "")}</Ext>]),
          ["ME Hub read relay for signer 2 (Netlify)", <Ext key="r" href="https://shipyard-hub-relay.netlify.app/health">shipyard-hub-relay.netlify.app</Ext>],
          ["Doctor API", <Ext key="d" href={`${DOCTOR_API}/health`}>{DOCTOR_API.replace("https://", "")}</Ext>],
          ["Telegram bot", <Ext key="b" href={BOT_LINK}>{BOT_LINK.replace("https://", "")}</Ext>],
        ]}
      />
      <Callout kind="tip" title="Check every address yourself" className="mt-6">
        <C>npx @shipyard-me/cli verify</C> reads each address and transaction above from ME testnet and compares it with what Shipyard claims.
      </Callout>
    </>
  );
}
