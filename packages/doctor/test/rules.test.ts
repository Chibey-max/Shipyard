import { describe, expect, it } from "vitest";
import { RULES, ruleById } from "../src/rules.ts";
import { diagnoseError, scanFiles } from "../src/engine.ts";
import { RULE_IDS, type ProjectFile, type RuleId } from "../src/types.ts";

interface RuleCase {
  /** error text the rule must win */
  error?: string;
  /** error text the rule must not claim */
  notError?: string;
  /** a project with the trap */
  bad?: ProjectFile[];
  /** the same project, fixed */
  good?: ProjectFile[];
}

const f = (path: string, text: string): ProjectFile => ({ path, text });
const webPkg = f("package.json", '{"dependencies":{"next":"15.0.0"}}');

/** DOC-01: one test per rule. */
const CASES: Record<RuleId, RuleCase> = {
  MAINNET_PORT: {
    error: "fetch http://118.175.0.247:1317/cosmos/bank/v1beta1/balances/me1x returned no balances",
    notError: "fetch http://118.175.0.247:11317/cosmos/bank/v1beta1/balances/me1x failed",
    bad: [f(".env", "ME_REST=http://118.175.0.247:1317")],
    good: [f(".env", "ME_REST=http://118.175.0.247:11317")],
  },
  DECIMALS: {
    error: "spendable balance 5umec is smaller than 2000000000000000000umec: insufficient funds",
    notError: "spendable balance 5umec is smaller than 200000000umec: insufficient funds",
    bad: [f("src/send.ts", 'const amount = parseUnits(mec, 6); // umec\nconst denom = "umec";')],
    good: [f("src/send.ts", 'const amount = mecToUmec(mec);\nconst denom = "umec";')],
  },
  KEY_PATH: {
    error: "derived me1abc from m/44'/60'/0'/0/0 but Keplr shows another address",
    notError: "derived me1abc from m/44'/118'/0'/0/0",
    bad: [f("src/wallet.ts", 'const w = await DirectSecp256k1HdWallet.fromMnemonic(m, { prefix: "me", hdPaths: [stringToPath("m/44\'/60\'/0\'/0/0")] });')],
    good: [f("src/wallet.ts", 'const w = await DirectSecp256k1HdWallet.fromMnemonic(m, { prefix: "me" });')],
  },
  PREFIX: {
    error: "decoding bech32 failed: invalid Bech32 prefix; expected me, got cosmos",
    notError: "decoding bech32 failed: invalid checksum",
    bad: [f("src/wallet.ts", 'import { SigningStargateClient } from "@cosmjs/stargate";\nconst opts = { prefix: "cosmos" };')],
    good: [f("src/wallet.ts", 'import { SigningStargateClient } from "@cosmjs/stargate";\nconst opts = { prefix: "me", valoper: { prefix: "mevaloper" } };')],
  },
  CHAIN_ID: {
    error: "signature verification failed; please verify account number (1), sequence (0) and chain-id (me_400-1): unauthorized",
    notError: "signature verification failed; please verify account number (1), sequence (0) and chain-id (mechain_400-1): unauthorized",
    bad: [f("src/chain.ts", 'export const CHAIN = "mechain_4000-1"; // https://beta-hub-26657.explorer-testnet.me'), f("hardhat.config.ts", 'url: "https://beta-hub-8545.explorer-testnet.me", chainId: 4000')],
    good: [f("src/chain.ts", 'export const CHAIN = "mechain_400-1";'), f("hardhat.config.ts", 'url: "https://beta-hub-8545.explorer-testnet.me", chainId: 400')],
  },
  HTTP_RPC: {
    error: "Mixed Content: The page at 'https://a.app/' was loaded over HTTPS, but requested an insecure resource 'http://118.175.0.247:11317/x'.",
    notError: "TypeError: Failed to fetch https://beta-hub-1317.explorer-testnet.me/x",
    bad: [webPkg, f("src/lib/me.ts", 'const REST = "http://118.175.0.247:11317";')],
    good: [webPkg, f("src/lib/me.ts", 'const REST = "https://beta-hub-1317.explorer-testnet.me";'), f("src/pages/api/me.ts", 'const REST = "http://118.175.0.247:11317";')],
  },
  STARGATE_OFF: {
    error: "Querier system error: Unsupported query type: 'Stargate queries are disabled'",
    notError: "Querier system error: Unsupported query type: 'path is not allowed from the contract'",
  },
  QUERY_NOT_ALLOWED: {
    error: "Unsupported query type: ''/metaearth.wstaking.Query/FixedDeposit' path is not allowed from the contract'",
    notError: "Generic error: Querier contract error: codespace: did, code: 111",
    bad: [f("src/contract.rs", 'let path = "/metaearth.wstaking.Query/FixedDeposit".to_string();')],
    good: [f("src/contract.rs", 'let path = "/metaearth.wstaking.Query/FixedDepositForSctPrompt".to_string();')],
  },
  DID_NOT_FOUND: {
    error: "Generic error: Querier contract error: codespace: did, code: 111",
    notError: "Generic error: Querier contract error: codespace: did, code: 112",
    bad: [f("src/meid.ts", 'const r = await fetch(`${rest}/metaearth/did/did?address=${a}`);\nif (!r.ok) throw new Error("ME ID query failed");')],
    good: [f("src/meid.ts", 'const r = await fetch(`${rest}/metaearth/did/did?address=${a}`);\nif (r.status === 404 || /not found/i.test(await r.text())) return null;')],
  },
  DID_INACTIVE: {
    error: "the ME ID of me1abc is inactive",
    notError: "the ME ID of me1abc is active",
    bad: [f("src/gate.ts", 'const info = (await get(`/metaearth/did/did?address=${a}`)).info;\nreturn info.kycLevel === "KYC_LEVEL_TWO";')],
    good: [f("src/gate.ts", 'const info = (await get(`/metaearth/did/did?address=${a}`)).info;\nreturn info.status === "DID_STATUS_ACTIVE" && info.kycLevel === "KYC_LEVEL_TWO";')],
  },
  RUST_EDITION: {
    error: "feature `edition2024` is required",
    notError: "error[E0432]: unresolved import `cosmwasm_std::Foo`",
    bad: [f("Cargo.lock", '[[package]]\nname = "zeroize"\nversion = "1.8.2"\n\n[[package]]\nname = "base64ct"\nversion = "1.7.3"\n')],
    good: [f("Cargo.lock", '[[package]]\nname = "zeroize"\nversion = "1.8.1"\n\n[[package]]\nname = "base64ct"\nversion = "1.6.0"\n')],
  },
  SIGNEXT: {
    error: 'Deserialization error: "sign extension operations support is not enabled (at offset 0x10)"',
    notError: "Deserialization error: unexpected end of file",
    bad: [f("package.json", '{"scripts":{"opt":"wasm-opt -Oz target/x.wasm -o artifacts/x.wasm"}}')],
    good: [f("package.json", '{"scripts":{"opt":"wasm-opt -Oz --signext-lowering target/x.wasm -o artifacts/x.wasm"}}'), f("test/x.test.ts", "// wasm-opt is mocked here")],
  },
  CRATE_NAMES: {
    error: "error: no matching package named `cosmwasm-std-me` found",
    notError: "error: failed to select a version for `cosmwasm-std`",
    bad: [f("Cargo.toml", '[dependencies]\ncosmwasm-std = "1.5"\ncosmwasm-me = "0.1"\n')],
    good: [f("Cargo.toml", '[dependencies]\ncosmwasm-std = "1.5"\ncosmwasm-schema = "1.5"\nshipyard-me-id = { path = "../me-id" }\n')],
  },
  EVM_TARGET: {
    error: "error code -32000: invalid opcode: PUSH0",
    notError: "error code -32000: execution reverted",
    bad: [f("foundry.toml", '[profile.default]\nsolc = "0.8.24"\n')],
    good: [f("foundry.toml", '[profile.default]\nsolc = "0.8.24"\nevm_version = "paris"\n')],
  },
  GAS_PRICE: {
    error: "insufficient fees; got: 100umec required: 10000umec: insufficient fee",
    notError: "out of gas in location: WriteFlat; gasWanted: 200000, gasUsed: 200417: out of gas",
    bad: [f("src/client.ts", 'const gasPrice = GasPrice.fromString("0.0025umec");')],
    good: [f("src/client.ts", 'const gasPrice = GasPrice.fromString("0.02umec");')],
  },
  FAUCET: {
    error: "spendable balance 0umec is smaller than 10000umec: insufficient funds",
    notError: "account sequence mismatch, expected 2, got 1",
  },
  SOLIDITY_ME_ID: {
    error: "my Solidity contract cannot read the caller's ME ID level",
    notError: "my Rust contract reads the ME ID fine",
    bad: [f("src/Club.sol", "interface IDid { function kycLevel(address) external view returns (uint8); }\ncontract Club { IDid constant did = IDid(address(0x0000000000000000000000000000000000000801)); }")],
    good: [f("src/Club.sol", 'import {MeIdGated} from "shipyard/MeIdGated.sol";\ncontract Club is MeIdGated { function join() external onlyMeId(1) {} }')],
  },
  ADDRESS_CONVERT: {
    error: "I made the me1 address with bech32.encode('me', keccak256(evmAddress)) and it is not the user's address",
    notError: "bech32 checksum failed for me1abc",
    bad: [f("src/convert.ts", 'export const toMe1 = (a: string) => bech32.encode("me", bech32.toWords(keccak_256(hexToBytes(a))));')],
    good: [f("src/convert.ts", 'export const toMe1 = (a: string) => bech32.encode("me", bech32.toWords(hexToBytes(a)));\nconst fromKey = (pubKey: Uint8Array) => bech32.encode("me", bech32.toWords(ripemd160(sha256(pubKey))));')],
  },
  NO_TEST_ME_ID: {
    error: '{"error":{"code":"NO_ME_ID","message":"this wallet has no ME ID"}}',
    notError: '{"error":{"code":"LEVEL_TOO_LOW","message":"level 1, needs 2"}}',
  },
  FLOAT_OPS: {
    error: "Error in middleware Gatekeeper: Float operator detected: F64Load { memarg: MemArg { align: 3 } }. The use of floats is not supported.",
    notError: "Error compiling Wasm: Could not compile: Validation error: Invalid opcode 0xc0",
    bad: [f("src/contract.rs", "let share: f64 = amount as f64 / 3.0;")],
    good: [f("src/contract.rs", "let share = amount.multiply_ratio(1u128, 3u128);"), f("src/tests.rs", "let x: f64 = 1.0;")],
  },
  BOND_NOT_SCT: {
    error: "query wasm contract failed: Generic error: fixed deposit query failed: codespace: staking, code: 1115",
    notError: "codespace: staking, code: 1163: region not exist",
    bad: [f("src/bond.ts", 'const msg = { typeUrl: "/metaearth.wstaking.MsgDoFixedDeposit", value };')],
    good: [f("src/bond.ts", 'const msg = { typeUrl: "/metaearth.wstaking.MsgDoFixedDepositForSctPrompt", value };')],
  },
};

describe("Doctor rules (DOC-01)", () => {
  it("has exactly the 21 rules, each with a match, cause, fix and source", () => {
    expect(RULES.map((r) => r.id)).toEqual([...RULE_IDS]);
    expect(RULES).toHaveLength(21);
    for (const r of RULES) {
      expect(r.matchError ?? r.scan, r.id).toBeTypeOf("function");
      expect(r.cause.length, r.id).toBeGreaterThan(30);
      expect(r.fix.length, r.id).toBeGreaterThan(0);
      expect(r.sources.length, r.id).toBeGreaterThan(0);
      for (const s of r.sources) expect(s, r.id).toMatch(/^https:\/\//);
      expect(JSON.stringify(r), r.id).not.toContain("—");
    }
  });

  for (const id of RULE_IDS) {
    it(id, () => {
      const c = CASES[id];
      const rule = ruleById(id);
      expect(c.error ?? c.bad, `${id} needs a test case`).toBeDefined();
      if (c.error) {
        const d = diagnoseError(c.error);
        expect(d.rule, c.error).toBe(id);
        expect(d.known).toBe(true);
        expect(d.evidence[0]!.text.length).toBeGreaterThan(0);
      }
      if (c.notError) expect(rule.matchError?.(c.notError) ?? null, c.notError).toBeNull();
      if (c.bad) {
        const found = scanFiles(c.bad).find((x) => x.rule === id);
        expect(found, `${id} should flag the bad project`).toBeDefined();
        expect(found!.evidence[0]!.file).toBeTruthy();
      }
      if (c.good) expect(scanFiles(c.good).map((x) => x.rule)).not.toContain(id);
    });
  }
});
