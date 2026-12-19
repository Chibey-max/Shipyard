import type { Metadata } from "next";
import { CodeBlock } from "@/components/shipyard/code-block";
import { Callout } from "@/components/shipyard/callout";
import { Block, C, DocHeader, DocLink, H2, H3, Prose, Table } from "@/components/docs/prose";

export const metadata: Metadata = { title: "Concepts" };

export default function Concepts() {
  return (
    <>
      <DocHeader slug="concepts" eyebrow="Start here" />

      <H2>ME ID</H2>
      <Prose>
        <p>
          An <strong>ME ID</strong> is ME Network&apos;s proof that a wallet belongs to a real, verified person. It lives in ME Hub&apos;s identity module as a DID record
          with a status, a KYC level, a region and at most one linked sub-account. Shipyard never stores the DID itself: only <C>keccak256</C> of it leaves a signer.
        </p>
        <p>
          <strong>Only an active ME ID counts.</strong> Every Shipyard part treats an inactive ME ID as not verified, and treats &ldquo;not found&rdquo; and
          &ldquo;the chain failed&rdquo; as different things:
        </p>
      </Prose>
      <Table
        head={["ME Hub answers", "Shipyard reads it as"]}
        rows={[
          ["status DID_STATUS_ACTIVE", "verified, at its level"],
          ["any other status", "inactive: not verified"],
          [<C key="a">codespace did, code 111</C>, "no ME ID (level none)"],
          ["any other error", "an error, never “not verified”"],
        ]}
      />

      <H2>Levels</H2>
      <Table
        head={["Level", "Name", "Typical use"]}
        rows={[
          ["0", "None", "No ME ID, or not active"],
          ["1", "Real person", "One human, one seat: polls, memberships, airdrops"],
          ["2", "Advanced", "Higher trust: escrow, money moving between strangers"],
          ["3 to 5", "Higher KYC tiers", "Supported by the kits; rare on testnet today"],
        ]}
      />
      <Prose>
        <p>
          Contracts ask for a minimum: <C>require_me_id(q, addr, KycLevel::One)</C> in Rust, <C>onlyMeId(1)</C> in Solidity. A level 2 ME ID passes a level 1
          check.
        </p>
      </Prose>

      <H2>Addresses</H2>
      <Prose>
        <p>
          Every ME account has two spellings of the same 20 bytes: <C>me1...</C> (bech32, used by ME Hub and CosmWasm) and <C>0x...</C> (used by the EVM). Convert
          freely; they are one account.
        </p>
      </Prose>
      <Block>
        <CodeBlock lang="bash" code={"shipyard convert me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl\n# me1  me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl\n# 0x   0x045e87cE89CC72AFA206741A859c13Ad7B291a19"} />
      </Block>
      <H3>Two kinds of keys</H3>
      <Prose>
        <ul>
          <li>
            <strong>Cosmos keys</strong> (secp256k1, coin type 118, CosmJS&apos;s default): the address is <C>ripemd160(sha256(pubkey))</C>. They sign Cosmos
            transactions but cannot send EVM transactions.
          </li>
          <li>
            <strong>Ethereum keys</strong> (eth_secp256k1, what ME Pass and MetaMask use): the address is the last 20 bytes of <C>keccak256(pubkey)</C>. They sign both
            EVM transactions and Cosmos transactions.
          </li>
        </ul>
      </Prose>

      <H2>Sub-accounts</H2>
      <Prose>
        <p>
          An ME ID can link <strong>one sub-account</strong>, so a person can use a second address under the same identity. ME&apos;s rules (from the{" "}
          <C>x/kyc</C> module):
        </p>
        <ul>
          <li>The main account must be a Cosmos-key wallet with an active ME ID. Ethereum-key accounts cannot have a sub-account.</li>
          <li>The sub-account is the Ethereum-key address of the same private key, so it is the one that sends EVM transactions.</li>
          <li>
            ME&apos;s ME ID query answers only for main addresses: ask it about a sub-account and it says &ldquo;not found&rdquo;. Pass the main address as well (
            <C>require_me_id_via_main</C> in Rust, <C>main</C> in the attester API).
          </li>
        </ul>
      </Prose>
      <Callout kind="tip" className="mt-6">
        One person, one seat holds across both: Shipyard&apos;s templates key seats by the ME ID, not the wallet. We proved it on testnet: the main wallet took a seat,
        and the same person&apos;s sub-account was refused &ldquo;this ME ID already holds a seat&rdquo;.
      </Callout>

      <H2>MEC and umec</H2>
      <Prose>
        <p>
          MEC has <strong>8 decimals</strong> on ME Hub: <C>1 MEC = 100,000,000 umec</C>. Amounts in transactions, contracts and fees are in <C>umec</C>. The EVM
          shows balances with 18 decimals, as every EVM chain does, but the bank module and every Cosmos message use 8.
        </p>
      </Prose>
      <Block>
        <CodeBlock lang="typescript" title="units.ts" code={'import { mecToUmec, umecToMec } from "@shipyard-me/sdk";\n\nmecToUmec("0.5");        // 50000000n, exact\numecToMec(10000000000n);  // "100"'} />
      </Block>
      <Callout kind="trap" title="Not 18, not 6" className="mt-6">
        Copying <C>parseEther</C> or <C>1e6</C> from another chain moves the wrong amount by orders of magnitude. Doctor flags both.
      </Callout>

      <H2>Fees</H2>
      <Prose>
        <p>
          Gas price is <C>0.02umec</C>, and every transaction pays at least <strong>10,000 umec</strong> (0.0001 MEC). ME refuses anything lower with{" "}
          <C>fee must greater than or equal 10000umec</C>. CosmJS&apos;s automatic fee does not know this floor; Shipyard&apos;s CLI and SDK apply it for you.
        </p>
      </Prose>

      <H2>Proofs for Solidity</H2>
      <Prose>
        <p>
          ME&apos;s EVM cannot read the identity module. So three independent signers on three hosts read the ME ID from ME Hub, each signs an EIP-712 statement, and{" "}
          <C>MeIdRegistry</C> stores it once 2 of 3 agree. A proof lasts 30 days and is checked for expiry on every read. Full detail:{" "}
          <DocLink slug="verify" />.
        </p>
      </Prose>
    </>
  );
}
