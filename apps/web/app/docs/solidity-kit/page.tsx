import type { Metadata } from "next";
import { CodeBlock, CodeTabs } from "@/components/shipyard/code-block";
import { Callout } from "@/components/shipyard/callout";
import { Addr, Block, C, DocHeader, DocLink, Ext, H2, H3, Prose, Table } from "@/components/docs/prose";
import { DEPLOYED, NPM } from "@/lib/docs";

export const metadata: Metadata = { title: "ME ID Kit for Solidity" };

const POLL = `// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {MeIdGated} from "@shipyard-me/contracts/MeIdGated.sol";
import {IMeIdRegistry} from "@shipyard-me/contracts/IMeIdRegistry.sol";

contract Poll is MeIdGated {
    constructor(IMeIdRegistry registry) MeIdGated(registry) {}

    function vote(uint8 option) external onlyMeId(1) {
        oneHumanOneSeat(_callerDid()); // a second wallet of the same person reverts
        // one verified person, one vote
    }
}`;

const WITH_PROOF = `import {MeIdAttestation} from "@shipyard-me/contracts/MeIdAttestation.sol";

// Verify and act in one transaction: the proof is stored in the registry on the way.
function voteWithProof(uint8 option, MeIdAttestation calldata att, bytes[] calldata sigs)
    external
    withMeId(att, sigs, 1)
{
    oneHumanOneSeat(att.didHash);
}`;

const FOUNDRY = `[profile.default]
libs = ["node_modules", "lib"]
solc_version = "0.8.24"
evm_version = "paris"
remappings = [
  "@shipyard-me/contracts/=node_modules/@shipyard-me/contracts/",
  "@openzeppelin/contracts/=node_modules/@openzeppelin/contracts/",
]

[rpc_endpoints]
me_testnet = "https://beta-hub-8545.explorer-testnet.me"`;

const HARDHAT = `// hardhat.config.ts
export default {
  solidity: { version: "0.8.24", settings: { evmVersion: "paris" } },
  networks: {
    meTestnet: { url: "https://beta-hub-8545.explorer-testnet.me", chainId: 400, accounts: [process.env.SHIPYARD_EVM_KEY!] },
  },
};`;

const JS = `import deployments from "@shipyard-me/contracts/deployments/testnet.json" with { type: "json" };
import registry from "@shipyard-me/contracts/abi/MeIdRegistry.json" with { type: "json" };

// deployments.MeIdRegistry.address, registry.abi
const level = await client.readContract({
  address: deployments.MeIdRegistry.address,
  abi: registry.abi,
  functionName: "levelOf",
  args: [account],
}); // 0 when there is no live proof`;

const STRUCT = `struct MeIdAttestation {
    address subject;   // EVM address being vouched for
    bytes32 didHash;   // keccak256 of the DID string
    uint8   kycLevel;  // 1 Real person, 2 Advanced, up to 5
    uint64  issuedAt;  // unix seconds
    uint64  expiresAt; // at most 30 days after issuedAt
    uint256 nonce;     // single use
}`;

export default function SolidityKit() {
  return (
    <>
      <DocHeader slug="solidity-kit" eyebrow="Build" />

      <Prose>
        <p>
          ME&apos;s EVM cannot read the identity module, so a Solidity contract cannot see ME ID on its own. The kit bridges that: three independent attesters read the
          ME ID from ME Hub and sign an EIP-712 statement, <C>MeIdRegistry</C> stores it once 2 of 3 agree, and your contract gates on it with one modifier.
        </p>
      </Prose>

      <H2>Install</H2>
      <Block>
        <CodeTabs
          npm="@shipyard-me/contracts"
          tabs={[
            { label: "npm", lang: "bash", code: "npm i @shipyard-me/contracts" },
            { label: "pnpm", lang: "bash", code: "pnpm add @shipyard-me/contracts" },
            { label: "New project", lang: "bash", code: "npx create-me-dapp my-app --template poll", npm: "create-me-dapp" },
          ]}
        />
      </Block>
      <Prose>
        <p>
          <Ext href={NPM("@shipyard-me/contracts")}>@shipyard-me/contracts</Ext> ships the <C>.sol</C> sources at the package root, ABIs with bytecode under{" "}
          <C>abi/</C>, the templates under <C>templates/</C>, and the ME testnet addresses in <C>deployments/testnet.json</C>.
        </p>
      </Prose>

      <H3>Foundry</H3>
      <Block>
        <CodeBlock lang="toml" title="foundry.toml" code={FOUNDRY} highlight={[4]} />
      </Block>
      <Callout kind="trap" title="Keep the EVM target at paris" className="mt-6">
        ME testnet rejects the <C>PUSH0</C> opcode that Shanghai and later emit. Compile for <C>paris</C>. OpenZeppelin is pinned to v5.1.0, the last release that
        compiles for Paris without <C>mcopy</C>.
      </Callout>

      <H3>Hardhat</H3>
      <Prose>
        <p>Hardhat resolves the imports from node_modules with no extra config. Set the EVM version and the network:</p>
      </Prose>
      <Block>
        <CodeBlock lang="typescript" title="hardhat.config.ts" code={HARDHAT} />
      </Block>

      <H2>Gate a function</H2>
      <Block>
        <CodeBlock lang="solidity" title="src/Poll.sol" code={POLL} highlight={[10, 11]} />
      </Block>
      <Table
        head={["From MeIdGated", "What it does"]}
        rows={[
          [<C key="1">onlyMeId(minLevel)</C>, "Reverts unless the caller has a live proof in the registry at minLevel or higher."],
          [<C key="2">withMeId(att, sigs, minLevel)</C>, "Submits a fresh 2 of 3 proof when the caller is not verified yet, then checks it. The proof must be for the caller."],
          [<C key="3">oneHumanOneSeat(didHash)</C>, "Gives each ME ID one seat. A second wallet of the same person reverts with SeatTaken."],
          [<C key="4">oneHumanOneSeatIn(scope, didHash)</C>, "The same, with a separate seat set per scope (one per poll, for example)."],
          [<C key="5">_callerDid()</C>, "The caller's DID hash from the registry."],
          [<C key="6">seatHolder(didHash)</C>, "Which wallet holds the seat of an ME ID."],
        ]}
      />
      <Block>
        <CodeBlock lang="solidity" title="Verify and act in one transaction" code={WITH_PROOF} />
      </Block>

      <H3>Errors</H3>
      <Table
        head={["Error", "When"]}
        rows={[
          [<C key="1">NotVerified(account, have, need)</C>, "No live proof, or a level below need"],
          [<C key="2">NoMeId(account)</C>, "The registry holds no DID for the account"],
          [<C key="3">SubjectNotSender(subject, sender)</C>, "withMeId was given someone else's proof"],
          [<C key="4">SeatTaken(didHash, holder)</C>, "That ME ID already holds a seat with another wallet"],
        ]}
      />

      <H2>Get a proof</H2>
      <Prose>
        <p>
          A wallet gets into the registry through the attesters. Users do it on the <a href="/verify" className="docs-link">Verify page</a>; scripts and agents use{" "}
          <C>shipyard attest</C> or the SDK&apos;s <C>AttestClient</C>. The relayer pays the gas, so users need no MEC. See <DocLink slug="verify" />.
        </p>
      </Prose>
      <Block>
        <CodeBlock lang="bash" code={"SHIPYARD_EVM_KEY=0x... npx @shipyard-me/cli attest 0xYourAddress --min-level 1 --relay"} />
      </Block>

      <H2>Read from JavaScript</H2>
      <Block>
        <CodeBlock lang="typescript" code={JS} />
      </Block>

      <H2>The signed statement</H2>
      <Block>
        <CodeBlock lang="solidity" title="MeIdAttestation.sol" code={STRUCT} />
      </Block>
      <Prose>
        <p>
          EIP-712 domain: name <C>Shipyard MeIdRegistry</C>, version <C>1</C>, chain ID 400 on ME testnet, and the registry address. Revocation and rotation use{" "}
          <C>Revoke(address subject,uint256 nonce)</C> and <C>RotateAttester(address oldAttester,address newAttester,uint256 nonce)</C> under the same domain.
        </p>
      </Prose>

      <H2>Rules the registry enforces</H2>
      <Prose>
        <ul>
          <li>At least 2 of 3 signatures from current attesters, in strictly ascending signer order. Duplicates, unknown signers and malleable signatures revert.</li>
          <li>
            <C>issuedAt &lt;= now &lt; expiresAt</C>, a lifetime of at most 30 days, a level from 1 to 5, and a subject that is not zero.
          </li>
          <li>Every nonce is single use, across attestations, revocations and rotations.</li>
          <li>
            Expiry is checked on every read: <C>levelOf</C>, <C>isVerified</C> and <C>didOf</C> return 0 once a proof expires, with no transaction needed.
          </li>
          <li>
            <C>revoke</C> clears a proof and blocks any proof issued at or before the revocation.
          </li>
          <li>There is no owner. Revoking and rotating an attester need the same 2 of 3 signatures.</li>
        </ul>
      </Prose>

      <H2>Deployed on ME testnet</H2>
      <Table
        head={["Contract", "Address"]}
        rows={[
          ["MeIdRegistry (2 of 3)", <Addr key="1" value={DEPLOYED.registry} />],
          ["OneHumanOneVotePoll", <Addr key="2" value={DEPLOYED.poll} />],
          ["MeIdMembership", <Addr key="3" value={DEPLOYED.solMembership} />],
        ]}
      />
      <Callout kind="tip" title="Check it yourself" className="mt-6">
        <C>npx @shipyard-me/cli verify</C> reads every address above from ME testnet, with the registry&apos;s threshold and attesters, and exits 1 if anything changed.
      </Callout>
    </>
  );
}
