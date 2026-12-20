import type { Metadata } from "next";
import { CodeBlock } from "@/components/shipyard/code-block";
import { Callout } from "@/components/shipyard/callout";
import { Block, C, DocHeader, DocLink, H2, Prose } from "@/components/docs/prose";
import { TESTNET } from "@/lib/me";

export const metadata: Metadata = { title: "Troubleshooting" };

type Trap = { title: string; error?: string; cause: React.ReactNode; fix: React.ReactNode };

const TRAPS: { group: string; traps: Trap[] }[] = [
  {
    group: "Installing and running the CLI",
    traps: [
      {
        title: "shipyard: command not found",
        error: "zsh: command not found: shipyard",
        cause: "The global install failed, or npm puts global commands in a folder that is not on your PATH. Both are common with a system Node, whose global folder is /usr/local and owned by root.",
        fix: (
          <>
            Run any command without installing: <C>npx @shipyard-me/cli meid me1...</C>. To install, use a Node from nvm, or install into a folder you own:{" "}
            <C>npm i -g @shipyard-me/cli --prefix ~/.local</C>, then add <C>~/.local/bin</C> to your PATH. <C>npm prefix -g</C> shows where global commands go.
            Do not use sudo.
          </>
        ),
      },
      {
        title: "Permission denied during npm i -g",
        error: "npm error code EACCES ... permission denied, mkdir '/usr/local/lib/node_modules/@shipyard-me'",
        cause: "npm's global folder belongs to root.",
        fix: (
          <>
            Same as above: <C>--prefix ~/.local</C>, a Node from nvm, or <C>npx @shipyard-me/cli</C>.
          </>
        ),
      },
      {
        title: "Plain npx shipyard runs something else",
        cause: "The npm name shipyard belongs to an unrelated package.",
        fix: (
          <>
            Always use the full name: <C>npx @shipyard-me/cli &lt;command&gt;</C>.
          </>
        ),
      },
      {
        title: "Key in .env, but the CLI says there is none",
        error: "no key to sign with",
        cause: "The CLI reads SHIPYARD_EVM_KEY and SHIPYARD_MNEMONIC from the environment. It does not open .env files.",
        fix: (
          <>
            Export the file into your shell first: <C>set -a; . ./.env; set +a</C>, then run the command. Use a throwaway testnet key only.
          </>
        ),
      },
      {
        title: "Key is for a different address",
        error: "SHIPYARD_EVM_KEY is for 0x..., not 0x...",
        cause: "The key must belong to the address you name. Your me1 main address and a linked sub-account are different wallets with different keys.",
        fix: (
          <>
            Name the wallet the key belongs to. <C>shipyard convert &lt;address&gt;</C> turns me1 into 0x and back, so you can check.
          </>
        ),
      },
      {
        title: "JavaScript pasted into the terminal",
        error: "zsh: parse error near `}'",
        cause: "Lines such as const wallet = await ... are JavaScript. The shell cannot run them.",
        fix: (
          <>
            Save them in a <C>.mjs</C> file and run <C>node file.mjs</C>. For the usual jobs you do not need code: <C>shipyard convert</C> gives an address in
            both forms, and <C>shipyard attest</C> signs with your key for you.
          </>
        ),
      },
      {
        title: "Every request fails on one network",
        error: "fetch failed",
        cause: "Some Wi-Fi networks and providers drop ME testnet's endpoints, so every read fails while the chain itself is fine.",
        fix: (
          <>
            Switch network (a phone hotspot worked for us) and retry. <C>npx @shipyard-me/cli verify</C> tells you within a minute whether ME testnet is reachable
            from where you are.
          </>
        ),
      },
    ],
  },
  {
    group: "Proofs, votes and seats",
    traps: [
      {
        title: "Transaction reverts with no reason",
        error: "execution reverted",
        cause: "ME testnet refuses the transaction while estimating gas and returns no revert data, so wallets and cast show no reason. Nothing is sent and nothing is spent.",
        fix: (
          <>
            Repeat it as a read from the same wallet: <C>cast call &lt;contract&gt; &quot;vote(uint256)&quot; 0 --from &lt;wallet&gt; --rpc-url {TESTNET.evmRpc}</C>. The
            first four bytes of the revert data name the error; compare them with <C>cast sig &quot;AlreadyVoted(address)&quot;</C>,{" "}
            <C>cast sig &quot;NotVerified(address,uint8,uint8)&quot;</C> and <C>cast sig &quot;SeatTaken(bytes32,address)&quot;</C>.
          </>
        ),
      },
      {
        title: "NotVerified, although the wallet has an ME ID",
        error: "NotVerified(account, 0, 1)",
        cause: "Contracts read MeIdRegistry, not ME Hub. A wallet counts only once a proof for that exact 0x address is recorded. A proof for your main address does not cover a sub-account, and the other way round.",
        fix: (
          <>
            Prove the wallet that will send the transaction: <C>shipyard attest 0x... --relay</C> with <C>SHIPYARD_EVM_KEY</C> set to its key. For a sub-account add{" "}
            <C>--main me1...</C>. Or use the <a className="docs-link" href="/verify">Verify page</a>.
          </>
        ),
      },
      {
        title: "AlreadyVoted",
        error: "AlreadyVoted(0x...)",
        cause: "This wallet has voted in this poll. That is the template working: each wallet votes once.",
        fix: (
          <>
            Nothing to fix. <C>cast call &lt;poll&gt; &quot;results()(uint256[])&quot; --rpc-url {TESTNET.evmRpc}</C> shows the tally.
          </>
        ),
      },
      {
        title: "SeatTaken, or \"this ME ID already holds a seat\"",
        error: "SeatTaken(didHash, holder)  /  Failed (code 5, wasm) ... this ME ID already holds a seat",
        cause: "Another wallet of the same person already voted or joined. One person gets one seat, however many wallets they own.",
        fix: <>By design. Use the wallet named as the holder in the error.</>,
      },
      {
        title: "The Verify page shows a signer as down",
        cause: "The page checks each signer from your browser. On a slow network a check can time out even though the signer is up.",
        fix: (
          <>
            Reload the page. A proof needs only two of three signers. Each signer answers on <C>/health</C>, for example{" "}
            <C>curl https://shipyard-attester.vercel.app/health</C>.
          </>
        ),
      },
    ],
  },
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
