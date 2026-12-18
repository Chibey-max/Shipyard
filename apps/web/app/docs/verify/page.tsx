import type { Metadata } from "next";
import { CodeBlock, CodeTabs } from "@/components/shipyard/code-block";
import { Callout } from "@/components/shipyard/callout";
import { Addr, Block, C, DocHeader, DocLink, Ext, H2, H3, Prose, Step, Steps, Table } from "@/components/docs/prose";
import { DEPLOYED, SIGNER_URLS } from "@/lib/docs";

export const metadata: Metadata = { title: "Verify and attester API" };

const REQUEST = `{
  "address": "0x... (MetaMask) or me1... (Keplr, ME Pass)",
  "subject": "0x... the EVM address to vouch for (defaults to address when it is 0x)",
  "main": "me1... the main ME ID address, when address is its linked sub-account",
  "minLevel": 1,
  "nonce": "0x<64 hex>",
  "issuedAt": 1790000000,
  "proof": { "type": "personal_sign", "signature": "0x..." }
}`;

const RESPONSE = `{
  "signer": "0xE55555AFec56305C46A8E8c0751b4B77697752b5",
  "signature": "0x...",
  "digest": "0x...",
  "attestation": { "subject": "0x...", "didHash": "0x...", "kycLevel": 2, "issuedAt": 1790000000, "expiresAt": 1792592000, "nonce": "0x..." },
  "domain": { "name": "Shipyard MeIdRegistry", "version": "1", "chainId": 400, "verifyingContract": "${DEPLOYED.registry}" }
}`;

const ERROR = `{ "error": { "code": "LEVEL_TOO_LOW", "message": "ME ID level 1, needs 2", "have": 1, "need": 2 } }`;

const CURL = `S=${SIGNER_URLS[0].url}

curl -s "$S/health"
curl -s "$S/challenge?address=0xYou&nonce=0x$(openssl rand -hex 32)&issuedAt=$(date +%s)"`;

export default function VerifyDocs() {
  return (
    <>
      <DocHeader slug="verify" eyebrow="Build" />

      <Prose>
        <p>
          Three attesters on three hosts each read a wallet&apos;s ME ID from ME Hub on their own and sign an EIP-712 statement. When 2 of 3 agree, the relayer
          stores the proof in <C>MeIdRegistry</C> and pays the gas. The <a href="/verify" className="docs-link">Verify page</a>, <C>shipyard attest</C>, the MCP{" "}
          <C>attest</C> tool and the Telegram gate all use this same API.
        </p>
      </Prose>

      <H2>The flow</H2>
      <Steps>
        <Step title="Pick a session">
          <p>
            The client picks a random 32-byte <C>nonce</C> and <C>issuedAt</C> (now, in unix seconds). <C>AttestClient.session()</C> does this.
          </p>
        </Step>
        <Step title="Ask for the challenge">
          <p>
            <C>GET /challenge?address=&amp;nonce=&amp;issuedAt=</C> returns the message to sign and, for ME Pass, the transfer to send. Every signer returns the
            same answer, so you ask one.
          </p>
        </Step>
        <Step title="Prove the wallet">
          <ul>
            <li>
              MetaMask: <C>personal_sign</C> of the message.
            </li>
            <li>
              Keplr: <C>signArbitrary(chainId, me1, message)</C> (ADR-36).
            </li>
            <li>ME Pass: send the exact tiny amount with the memo code to the address given, within 10 minutes.</li>
          </ul>
          <p>Signing is free and sends no transaction.</p>
        </Step>
        <Step title="Collect two signatures">
          <p>
            <C>POST /attest</C> to at least two signers. Each checks the proof, reads the ME ID, checks it is active and at <C>minLevel</C>, and signs.
          </p>
        </Step>
        <Step title="Relay">
          <p>
            <C>POST /relay</C> with the attestation and the signatures. The relayer calls <C>MeIdRegistry.submit</C> and pays for it.
          </p>
        </Step>
      </Steps>

      <H2>Signers</H2>
      <Table
        head={["Signer", "URL"]}
        rows={SIGNER_URLS.map((s) => [s.name, <Ext key={s.url} href={`${s.url}/health`}>{s.url.replace("https://", "")}</Ext>])}
      />
      <Callout kind="warning" title="The Render signer sleeps" className="mt-6">
        Render&apos;s free tier stops the service after 15 idle minutes. The first request after that can take about 50 seconds. Clients ask all three, so two awake
        signers are enough to finish.
      </Callout>

      <H2>Endpoints</H2>
      <H3>POST /attest</H3>
      <Block>
        <CodeBlock lang="json" title="Request" code={REQUEST} />
      </Block>
      <Block>
        <CodeBlock lang="json" title="Response" code={RESPONSE} />
      </Block>
      <Prose>
        <p>
          <C>expiresAt</C> is <C>issuedAt</C> plus 30 days. Only the DID&apos;s hash leaves the signer, never the DID. A transfer proof also returns{" "}
          <C>txHash</C>.
        </p>
      </Prose>

      <H3>POST /relay</H3>
      <Prose>
        <p>
          Body <C>{"{ attestation, signatures: [...] }"}</C>, returns <C>{"{ txHash, signers }"}</C>. Signatures may come in any order with junk mixed in: the
          relayer recovers each signer, drops non-attesters and duplicates, sorts by signer, and simulates the call before it sends.
        </p>
      </Prose>

      <H3>GET /health</H3>
      <Prose>
        <p>
          The signer address, chain, registry and version. <C>?deep=1</C> also pings ME Hub and answers 503 when it is down.
        </p>
      </Prose>
      <Block>
        <CodeBlock lang="bash" code={CURL} />
      </Block>

      <H2>Errors</H2>
      <Block>
        <CodeBlock lang="json" code={ERROR} />
      </Block>
      <Table
        head={["Code", "HTTP", "Meaning"]}
        rows={[
          [<C key="1">BAD_REQUEST</C>, "400", "Malformed request"],
          [<C key="2">STALE_REQUEST</C>, "400", "issuedAt is in the future or over 15 minutes old. Start a new session."],
          [<C key="3">PROOF_INVALID</C>, "401", "The signature does not match the address"],
          [<C key="4">TRANSFER_NOT_SEEN</C>, "404", "The transfer is not on chain yet. expiresAt and expired say whether to keep waiting."],
          [<C key="5">NO_ME_ID</C>, "404", "No ME ID (ME Hub did code 111)"],
          [<C key="6">INACTIVE</C>, "403", "The ME ID is not active"],
          [<C key="7">LEVEL_TOO_LOW</C>, "403", "Active, but below minLevel. Carries have and need."],
          [<C key="8">NOT_LINKED</C>, "403", "The wallet is neither the main address nor its linked sub-account"],
          [<C key="9">HUB_ERROR</C>, "502", "ME Hub failed. Never read as verified or as no ME ID. Retry."],
          [<C key="10">RATE_LIMITED</C>, "429", "30 a minute per IP, 10 per address. Wait for retry-after."],
        ]}
      />

      <H2>Sub-accounts</H2>
      <Prose>
        <p>
          ME Hub answers ME ID queries only for main addresses. A MetaMask wallet that is a linked sub-account passes <C>main</C>, and the signer checks that the
          main address&apos;s ME ID lists that wallet as its sub-account. Keplr and ME Pass users prove the main address and name the linked 0x wallet as{" "}
          <C>subject</C>.
        </p>
      </Prose>

      <H2>Link to the Verify page</H2>
      <Prose>
        <p>Send people to the Verify page from your own app, and they come back verified:</p>
      </Prose>
      <Block>
        <CodeTabs
          tabs={[
            { label: "URL", lang: "bash", code: "https://shipyard-me.vercel.app/verify?app=My%20DAO&min=2&return=https%3A%2F%2Fmy-dao.example%2Fjoin" },
            {
              label: "TypeScript",
              lang: "typescript",
              code: `const url = new URL("https://shipyard-me.vercel.app/verify");
url.searchParams.set("app", "My DAO");        // shown to the user
url.searchParams.set("min", "2");             // the level your contract needs
url.searchParams.set("return", location.href); // where to send them after
location.assign(url);`,
            },
          ]}
        />
      </Block>
      <Table
        head={["Param", "Meaning"]}
        rows={[
          [<C key="1">app</C>, "Your app's name, shown on the page (up to 40 characters)"],
          [<C key="2">min</C>, "The minimum level: 1 Real person or 2 Advanced"],
          [<C key="3">return</C>, "Where the button back to your app goes once the proof is on chain. An https address or a path on this site."],
        ]}
      />

      <H2>Privacy and limits</H2>
      <Prose>
        <ul>
          <li>Logs hold addresses, transaction hashes and outcome codes only. No IPs, DIDs or signatures.</li>
          <li>No database and no shared state: each signer reads the chain itself.</li>
          <li>
            The registry is at <Addr value={DEPLOYED.registry} />. Its contract rules are on <DocLink slug="solidity-kit" />.
          </li>
        </ul>
      </Prose>
    </>
  );
}
