import type { Metadata } from "next";
import { CodeBlock } from "@/components/shipyard/code-block";
import { Callout } from "@/components/shipyard/callout";
import { Block, C, DocHeader, DocLink, H2, Prose } from "@/components/docs/prose";
import { TESTNET } from "@/lib/me";

export const metadata: Metadata = { title: "Troubleshooting" };

type Trap = { title: string; error?: string; cause: React.ReactNode; fix: React.ReactNode };

const TRAPS: { group: string; traps: Trap[] }[] = [
  {
    group: "Requests and accounts",
    traps: [
      {
        title: "403 from every testnet endpoint",
        error: "HTTP 403 Forbidden",
        cause: "The testnet endpoints refuse requests with no User-Agent header. ethers sends none in Node.",
        fix: (
          <>
            Set a User-Agent on every request. The SDK and CLI do this; for ethers in Node, use the SDK&apos;s <C>evmProvider()</C>.
          </>
        ),
      },
      {
        title: "Wallet has no MEC",
        error: "spendable balance 0umec is smaller than 10000umec: insufficient funds",
        cause: "A new testnet account starts empty.",
        fix: (
          <>
            Get testnet MEC from the <a className="docs-link" href={TESTNET.faucet}>faucet</a>.
          </>
        ),
      },
      {
        title: "ME Pass shows an ME ID but testnet says none",
        error: "codespace did code 111: DID not found",
        cause: "ME Pass shows your mainnet ME ID and balance. Testnet is a separate chain.",
        fix: (
          <>
            Get a testnet ME ID from the &quot;Testnet ME ID&quot; tab of the <a className="docs-link" href={TESTNET.faucet}>faucet</a>. Check it with{" "}
            <C>shipyard meid &lt;me1...&gt;</C>.
          </>
        ),
      },
      {
        title: "A sub-account has no ME ID",
        cause: "ME answers ME ID queries only for main addresses. A linked sub-account has no record of its own.",
        fix: (
          <>
            Look up the main me1 address; its <C>subAccount</C> names the linked wallet. In Rust use <C>require_me_id_via_main</C>; with the attesters pass{" "}
            <C>main</C>.
          </>
        ),
      },
      {
        title: "\"Not found\" treated as an error, or an error treated as \"not found\"",
        error: "codespace did code 111",
        cause: "Only did code 111 means \"no ME ID\". Every other failure is a real error, and only an ACTIVE ME ID counts as verified.",
        fix: (
          <>
            Use <C>readMeId</C> or <C>require_me_id</C>, which make this distinction for you.
          </>
        ),
      },
    ],
  },
  {
    group: "Amounts and fees",
    traps: [
      {
        title: "Amounts off by 100 or 10 billion",
        cause: "MEC has 8 decimals: 1 MEC = 100,000,000 umec. Code written for 6 or 18 decimals is wrong by a large factor.",
        fix: (
          <>
            Use <C>mecToUmec</C> and <C>umecToMec</C> from the SDK, or <C>mec_to_umec</C> in Rust. On the EVM side, balances are wei with 18 decimals.
          </>
        ),
      },
      {
        title: "Fee below the floor",
        error: "fee must greater than or equal 10000umec: got 7644umec: insufficient fee",
        cause: "Every Cosmos transaction pays at least 10,000 umec, whatever its gas. CosmJS's \"auto\" fee falls under it for small transactions.",
        fix: (
          <>
            Pay <C>max(gas x 1.4 x 0.02, 10000)</C> umec. <C>shipyard deploy</C> does.
          </>
        ),
      },
      {
        title: "Mainnet REST answers for the wrong chain",
        error: "invalid Bech32 prefix; expected gc, got me",
        cause: "Port 1317 on the mainnet host is an old chain.",
        fix: (
          <>
            Use port <C>11317</C> for mainnet reads.
          </>
        ),
      },
    ],
  },
  {
    group: "Solidity",
    traps: [
      {
        title: "Deploy fails with an invalid opcode",
        error: "rpc error: code = Internal desc = invalid opcode: PUSH0",
        cause: "Solidity 0.8.20 and later target Shanghai by default and emit PUSH0, which ME testnet rejects.",
        fix: (
          <>
            Set <C>evm_version = &quot;paris&quot;</C> in foundry.toml, or <C>evmVersion: &quot;paris&quot;</C> in Hardhat. OpenZeppelin 5.1.0 is the last
            release that compiles for Paris.
          </>
        ),
      },
      {
        title: "Solidity cannot read ME ID",
        cause: "ME's EVM has no precompile for the identity module.",
        fix: (
          <>
            Use the attesters and <C>MeIdRegistry</C>: see <DocLink slug="solidity-kit" />.
          </>
        ),
      },
      {
        title: "NotVerified after a proof expired",
        error: "NotVerified(account, 0, 1)",
        cause: "Proofs last at most 30 days, and reads return 0 once one expires.",
        fix: (
          <>
            Get a new proof on the <a className="docs-link" href="/verify">Verify page</a> or with <C>shipyard attest --relay</C>.
          </>
        ),
      },
    ],
  },
  {
    group: "Rust and CosmWasm",
    traps: [
      {
        title: "Upload rejected for floats",
        error: "Float operator detected: F64Load ... The use of floats is not supported",
        cause: "ME refuses any wasm with a float instruction, even one that never runs. serde's default error messages can link float formatting in.",
        fix: (
          <>
            Remove float use from the contract and its dependencies. <C>shipyard-me-id</C> links none; <C>shipyard doctor</C> finds <C>f32</C> and <C>f64</C> in
            your source.
          </>
        ),
      },
      {
        title: "Upload rejected for sign-extension opcodes",
        error: "Validation error: Invalid opcode 0xc0",
        cause: "Rust 1.78 emits sign-extension instructions that ME's wasmvm rejects.",
        fix: (
          <>
            Optimise with <C>wasm-opt -Oz --signext-lowering</C>, or run <C>shipyard compile</C>.
          </>
        ),
      },
      {
        title: "Wasm over 800 KB",
        cause: "Rust 1.78 ships std for wasm32 with debug info, so a release build can be about 1.6 MB.",
        fix: (
          <>
            Set <C>strip = true</C> in the release profile and run <C>wasm-opt --strip-debug</C>. That gives about 220 KB.
          </>
        ),
      },
      {
        title: "Build fails on Rust 1.78",
        error: "failed to download `zeroize v1.8.2` ... feature `edition2024` is required",
        cause: "Newer zeroize and base64ct need a newer Rust than ME's toolchain.",
        fix: (
          <>
            <C>cargo update -p zeroize --precise 1.8.1 &amp;&amp; cargo update -p base64ct --precise 1.6.0</C>
          </>
        ),
      },
      {
        title: "Contract query refused",
        error: "Unsupported query type: 'Stargate queries are disabled'",
        cause: "ME lets contracts make three queries only: ME ID, one fixed deposit, and a region. Other Stargate paths are refused.",
        fix: (
          <>
            Use <C>me_id</C>, <C>fixed_deposit</C> and <C>region</C> from <DocLink slug="rust-kit" />, on an upgraded testnet node.
          </>
        ),
      },
      {
        title: "Fixed deposit not found",
        error: "staking, code: 1115",
        cause: "Contracts read only deposits made with MsgDoFixedDepositForSctPrompt, which needs an ME ID and at least 0.01 MEC.",
        fix: <>Make the bond with MsgDoFixedDepositForSctPrompt, then pass its ID to the contract.</>,
      },
      {
        title: "Crate not found",
        error: "no matching package named `cosmwasm-std-derive` found",
        cause: "Guides name ME crates that do not exist.",
        fix: (
          <>
            The crate is <C>shipyard-me-id</C>.
          </>
        ),
      },
    ],
  },
  {
    group: "Shipyard services",
    traps: [
      {
        title: "A signer or Doctor answers slowly",
        cause: "The signers and Doctor are serverless functions that do not sleep; a cold start adds about a second. Slower answers come from ME testnet's own gateway.",
        fix: <>Retry. Attesting needs only two of three signers, so one slow signer does not stop a proof.</>,
      },
      {
        title: "ME Hub refuses requests from Cloudflare",
        error: "403 Forbidden",
        cause: "Since Dec 18, 2026, ME testnet's gateway answers 403 to every request from Cloudflare's network, Workers included.",
        fix: (
          <>
            Read ME Hub from another host. Shipyard's Cloudflare signer reads it through a small read-only relay on Netlify.
          </>
        ),
      },
      {
        title: "ME ID reads are slow",
        cause: "An ME ID read on testnet takes about 4 seconds and sometimes passes 10.",
        fix: <>The SDK allows 15 seconds and retries once. Do the same in your own code.</>,
      },
    ],
  },
];

export default function Troubleshooting() {
  return (
    <>
      <DocHeader slug="troubleshooting" eyebrow="Reference" />

      <Prose>
        <p>
          The traps people hit on ME Network, each with the error you see, the cause and the fix. Every one was met for real while building Shipyard. For an error
          not on this page, ask Doctor:
        </p>
      </Prose>
      <Block>
        <CodeBlock lang="bash" code={'npx @shipyard-me/cli doctor "<paste the error>"\nnpx @shipyard-me/cli doctor            # scan this project for every trap below'} />
      </Block>

      {TRAPS.map((g) => (
        <section key={g.group}>
          <H2>{g.group}</H2>
          <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-3">
            {g.traps.map((t) => (
              <article key={t.title} className="card min-w-0 p-5">
                <h3 className="text-[16px] font-semibold tracking-[-0.01em]">{t.title}</h3>
                {t.error && (
                  <pre className="mt-3 overflow-x-auto rounded-md border border-line bg-raised px-3 py-2 font-mono text-[12.5px] text-muted">
                    <code>{t.error}</code>
                  </pre>
                )}
                <dl className="mt-3 grid gap-2 text-[14.5px] leading-relaxed">
                  <div>
                    <dt className="inline font-medium text-text">Cause. </dt>
                    <dd className="inline text-muted">{t.cause}</dd>
                  </div>
                  <div>
                    <dt className="inline font-medium text-text">Fix. </dt>
                    <dd className="inline text-muted">{t.fix}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </section>
      ))}

      <Callout kind="tip" title="Found a new one?" className="mt-10">
        Open an issue with the error text, and it can become a Doctor rule. See <DocLink slug="doctor" />.
      </Callout>
    </>
  );
}
