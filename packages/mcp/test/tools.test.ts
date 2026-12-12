import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { Wallet, keccak256, toUtf8Bytes } from "ethers";
import { Secp256k1HdWallet } from "@cosmjs/amino";
import type { CosmWasmDeployer, Deployers } from "@shipyard-me/cli";
import { createApp } from "../../../services/attester/src/app.ts";
import { HubClient } from "../../../services/attester/src/hub.ts";
import { FakeHub, testConfig } from "../../../services/attester/test/helpers.ts";
import { TEST_KEYS } from "../../../services/attester/test/vector.ts";
import { connect, fakeRunner, mockFetch, tempDir } from "./helpers.ts";

const ADDR = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const ME1 = "me1wzvhjux9rqfdcwspp37srdgwp5tac7wgc9jya3";
const HASH = "AB".repeat(32);

const TOOL_NAMES = [
  "me_id_lookup", "get_balance", "get_tx", "chain_query", "convert_address", "list_templates",
  "scaffold_project", "compile", "run_tests", "deploy", "attest", "doctor",
];

function foundry(): string {
  const d = tempDir();
  writeFileSync(join(d, "foundry.toml"), "[profile.default]\n");
  return d;
}

function cosmwasm(): string {
  const d = tempDir();
  writeFileSync(join(d, "Cargo.toml"), '[package]\nname = "x"\n[dependencies]\ncosmwasm-std = "1.5"\n');
  return d;
}

function cosmRunner(codes: Record<string, number> = {}) {
  return fakeRunner(codes, (cmd, args, cwd) => {
    if (cmd === "cargo" && args[0] === "build") {
      const rel = join(cwd, "target", "wasm32-unknown-unknown", "release");
      mkdirSync(rel, { recursive: true });
      writeFileSync(join(rel, "me_poll.wasm"), Buffer.from([0, 97, 115, 109]));
    }
    if (cmd === "npx") writeFileSync(args[args.length - 1]!, Buffer.from([0, 97, 115, 109]));
  });
}

function fakeCosm() {
  const sent: string[] = [];
  const client: CosmWasmDeployer = {
    address: "me1deployer",
    chainId: async () => "mechain_400-1",
    upload: async () => (sent.push("upload"), { codeId: 7, txHash: "C0DE".repeat(16) }),
    instantiate: async () => (sent.push("instantiate"), { address: "me1contract", txHash: "1A57".repeat(16) }),
  };
  return { deployers: { cosmwasm: async () => client } satisfies Deployers, sent };
}

describe("shipyard-mcp tool list (MCP-01)", () => {
  it("exposes exactly the 12 tools, each with a JSON schema", async () => {
    const { client } = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([...TOOL_NAMES].sort());
    for (const t of tools) {
      expect(t.inputSchema.type, t.name).toBe("object");
      expect(t.description!.length, t.name).toBeGreaterThan(20);
    }
    const deploy = tools.find((t) => t.name === "deploy")!;
    expect(Object.keys(deploy.inputSchema.properties!)).toContain("confirm");
    expect(tools.find((t) => t.name === "me_id_lookup")!.inputSchema.required).toEqual(["address"]);
    expect(tools.find((t) => t.name === "get_balance")!.annotations?.readOnlyHint).toBe(true);
  });

  it("rejects arguments that break the schema", async () => {
    const { callTool } = await connect();
    const r = await callTool("scaffold_project", { template: "casino", name: "x" });
    expect(r.isError).toBe(true);
  });

  it("serves the network reference and trap list as resources", async () => {
    const { client } = await connect();
    const { resources } = await client.listResources();
    expect(resources.map((r) => r.uri).sort()).toEqual(["shipyard://network", "shipyard://traps"]);
    const net = JSON.parse(((await client.readResource({ uri: "shipyard://network" })).contents[0] as { text: string }).text);
    expect(net.constants.decimals).toBe(8);
    expect(net.testnet.evmChainId).toBe(400);
    const traps = ((await client.readResource({ uri: "shipyard://traps" })).contents[0] as { text: string }).text;
    expect(traps).toContain("8 decimals");
    expect(traps).not.toContain("\u2014");
  });
});

describe("read tools", () => {
  it("me_id_lookup: level, DID hash and sub-account", async () => {
    const fetch = mockFetch({ "/metaearth/did/did": { info: { did: "did:me:abc", status: "DID_STATUS_ACTIVE", kycLevel: "KYC_LEVEL_TWO", sub_account: ADDR } } });
    const { callTool } = await connect({ fetch });
    const r = await callTool("me_id_lookup", { address: ADDR });
    expect(r.isError).toBe(false);
    expect(r.data).toMatchObject({ address: ME1, level: 2, verified: true, did: "did:me:abc", didHash: keccak256(toUtf8Bytes("did:me:abc")), subAccount: ADDR });
    expect(r.text).toContain("L2 Advanced, active");
  });

  it("me_id_lookup: not found is no ME ID; any other error is an error", async () => {
    const missing = await connect({ fetch: mockFetch({ "/metaearth/did/did": () => Response.json({ code: 111, codespace: "did", message: "x" }, { status: 404 }) }) });
    const none = await missing.callTool("me_id_lookup", { address: ME1 });
    expect(none.data).toMatchObject({ status: "none", verified: false });
    expect(none.text).toContain("main me1 address");
    const broken = await connect({ fetch: mockFetch({ "/metaearth/did/did": () => Response.json({ code: 13, codespace: "sdk", message: "boom" }, { status: 500 }) }) });
    const err = await broken.callTool("me_id_lookup", { address: ME1 });
    expect(err.isError).toBe(true);
    expect(err.text).toContain("HTTP");
    expect(err.text).toContain("Call the doctor tool");
  });

  it("get_balance: MEC with 8 decimals", async () => {
    const { callTool } = await connect({ fetch: mockFetch({ "/cosmos/bank/v1beta1/balances/": { balances: [{ denom: "umec", amount: "250000000" }] } }) });
    const r = await callTool("get_balance", { address: ADDR });
    expect(r.data).toMatchObject({ umec: "250000000", mec: "2.5" });
    expect(r.text).toContain("2.5 MEC");
  });

  it("get_tx: explorer link; a failed tx suggests Doctor", async () => {
    const answer = (code: number) =>
      mockFetch({
        "/cosmos/tx/v1beta1/txs/": {
          tx_response: { txhash: HASH, height: "9", code, codespace: code ? "sdk" : "", raw_log: code ? "insufficient fees" : "", gas_used: "5", gas_wanted: "9", timestamp: "t", tx: { body: { messages: [], memo: "" } } },
        },
      });
    const ok = await (await connect({ fetch: answer(0) })).callTool("get_tx", { hash: HASH });
    expect(ok.text).toContain(`https://www.explorer-testnet.me/en-US/transactions/${HASH}?netType=hub`);
    expect(ok.text).not.toContain("doctor");
    const bad = await (await connect({ fetch: answer(13) })).callTool("get_tx", { hash: HASH });
    expect(bad.text).toContain("Call the doctor tool");
  });

  it("chain_query: allow-listed paths only", async () => {
    const { callTool } = await connect({ fetch: mockFetch({ "/cosmos/base/tendermint/v1beta1/node_info": { default_node_info: { network: "mechain_400-1" } } }) });
    const r = await callTool("chain_query", { path: "/cosmos/base/tendermint/v1beta1/node_info" });
    expect(r.data.body.default_node_info.network).toBe("mechain_400-1");
    const no = await callTool("chain_query", { path: "/cosmos/feegrant/v1beta1/allowances/x" });
    expect(no.isError).toBe(true);
    expect(no.text).toContain("not allowed");
  });

  it("convert_address: both ways", async () => {
    const { callTool } = await connect();
    expect((await callTool("convert_address", { address: ADDR })).data).toEqual({ me1: ME1, evm: ADDR });
    expect((await callTool("convert_address", { address: ME1 })).data.evm).toBe(ADDR);
  });
});

describe("project tools", () => {
  it("list_templates: the four templates", async () => {
    const { callTool } = await connect();
    const r = await callTool("list_templates");
    expect(r.data.templates.map((t: { id: string }) => t.id)).toEqual(["membership", "poll", "escrow", "savings-circle"]);
    expect(r.text).toContain("poll (solidity)");
  });

  it("scaffold_project: runs create-me-dapp with the agent's parameters", async () => {
    const parent = tempDir();
    const r = fakeRunner({}, (_c, args, cwd) => mkdirSync(join(cwd, args[2]!)));
    const { callTool } = await connect({ cwd: parent, run: r.run });
    const ok = await callTool("scaffold_project", { template: "poll", name: "my-poll" });
    expect(ok.isError).toBe(false);
    expect(r.calls).toEqual(["npx -y create-me-dapp@latest my-poll --template poll --lang solidity --network testnet --yes"]);
    expect(ok.data).toMatchObject({ path: join(parent, "my-poll"), language: "solidity", requirement: "TPL-02" });
    expect(ok.text).toContain("run_tests");
    expect(ok.data.instantiate).toContain("minLevel, endsAt");
    expect((await callTool("scaffold_project", { template: "poll", name: "my-poll" })).text).toContain("already exists");
    expect((await callTool("scaffold_project", { template: "poll", name: "p2", language: "rust" })).text).toContain("comes in solidity");
    const fail = await (await connect({ cwd: parent, run: fakeRunner({ "npx -y": 1 }).run })).callTool("scaffold_project", { template: "escrow", name: "e" });
    expect(fail.isError).toBe(true);
    expect(fail.text).toContain("SCAFFOLD_FAILED");
  });

  it("scaffold_project: membership comes in both languages, with deploy args for each", async () => {
    const parent = tempDir();
    const r = fakeRunner({}, (_c, args, cwd) => mkdirSync(join(cwd, args[2]!)));
    const { callTool } = await connect({ cwd: parent, run: r.run });
    const rust = await callTool("scaffold_project", { template: "membership", name: "club-rs" });
    expect(rust.data).toMatchObject({ language: "rust", instantiate: '{"min_level":"one"}' });
    const sol = await callTool("scaffold_project", { template: "membership", name: "club-sol", language: "solidity" });
    expect(sol.data).toMatchObject({ language: "solidity", instantiate: "[registry, minLevel]", requirement: "TPL-01" });
    expect(r.calls[1]).toContain("--template membership --lang solidity");
  });

  it("compile and run_tests: run in the project folder", async () => {
    const d = foundry();
    const r = fakeRunner();
    const { callTool } = await connect({ run: r.run });
    expect((await callTool("compile", { path: d })).text).toContain("forge build");
    expect((await callTool("run_tests", { path: d })).text).toBe("All tests passed.");
    expect(r.calls).toEqual(["forge build", "forge test"]);
    const failing = await (await connect({ run: fakeRunner({ "forge test": 1 }).run })).callTool("run_tests", { path: d });
    expect(failing.data.ok).toBe(false);
    expect(failing.text).toContain("Tests failed");
    expect(failing.text).toContain("Call the doctor tool");
    const notProject = await callTool("compile", { path: tempDir() });
    expect(notProject.isError).toBe(true);
  });
});

describe("deploy refusals (MCP-02)", () => {
  const env = { SHIPYARD_MNEMONIC: "test only" };

  it("refuses mainnet without running anything", async () => {
    const r = cosmRunner();
    const { deployers, sent } = fakeCosm();
    const { callTool } = await connect({ env, run: r.run, deployers });
    const res = await callTool("deploy", { path: cosmwasm(), network: "mainnet", args: {}, confirm: true });
    expect(res.isError).toBe(true);
    expect(res.data.error.code).toBe("REFUSED_MAINNET");
    expect(r.calls).toEqual([]);
    expect(sent).toEqual([]);
  });

  it("refuses when tests fail, even with confirm", async () => {
    const r = cosmRunner({ "cargo test": 1 });
    const { deployers, sent } = fakeCosm();
    const res = await (await connect({ env, run: r.run, deployers })).callTool("deploy", { path: cosmwasm(), args: {}, confirm: true });
    expect(res.data.error.code).toBe("REFUSED_TESTS_FAILED");
    expect(res.text).toContain("Call the doctor tool");
    expect(r.calls).toEqual(["cargo test"]);
    expect(sent).toEqual([]);
  });

  it("needs an explicit confirm: true", async () => {
    const { deployers, sent } = fakeCosm();
    const { callTool } = await connect({ env, run: cosmRunner().run, deployers });
    for (const confirm of [undefined, false]) {
      const res = await callTool("deploy", { path: cosmwasm(), args: {}, ...(confirm === undefined ? {} : { confirm }) });
      expect(res.data.error.code).toBe("REFUSED_NO_CONFIRM");
      expect(res.text).toContain("confirm: true only if they say yes");
      expect(res.text).not.toContain("doctor");
    }
    expect((await callTool("deploy", { path: cosmwasm(), args: {}, confirm: "yes" })).isError).toBe(true);
    expect(sent).toEqual([]);
  });

  it("deploys with confirm and returns the explorer link", async () => {
    const { deployers, sent } = fakeCosm();
    const d = cosmwasm();
    const res = await (await connect({ env, run: cosmRunner().run, deployers })).callTool("deploy", { path: d, args: { min_level: "one" }, confirm: true });
    expect(res.isError).toBe(false);
    expect(sent).toEqual(["upload", "instantiate"]);
    expect(res.data).toMatchObject({ deployed: true, address: "me1contract", codeId: 7 });
    expect(res.text).toContain("https://www.explorer-testnet.me/en-US/transactions/");
    expect(existsSync(join(d, "deployments.json"))).toBe(true);
  });
});

const URLS = ["https://s0.test", "https://s1.test", "https://s2.test"];
function signers(hub: FakeHub): typeof fetch {
  const apps = TEST_KEYS.map((key) => createApp({ config: testConfig({ signerKey: key }), hub: new HubClient("https://hub.test", hub.fetch), wallet: new Wallet(key), log: () => {} }));
  return (async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const { signal: _s, ...rest } = init ?? {};
    return apps[URLS.findIndex((u) => new URL(u).host === url.host)]!.request(url.pathname + url.search, rest);
  }) as typeof fetch;
}

describe("attest", () => {
  it("wallet method: 2 of 3 proof", async () => {
    const hub = new FakeHub();
    const user = Wallet.createRandom();
    hub.setMeId(user.address, { did: "did:me:mcp", kycLevel: "KYC_LEVEL_ONE" });
    const { callTool } = await connect({ fetch: signers(hub), env: { SHIPYARD_SIGNERS: URLS.join(","), SHIPYARD_EVM_KEY: user.privateKey } });
    const r = await callTool("attest", { address: user.address });
    expect(r.isError).toBe(false);
    expect(r.data.signatures).toHaveLength(3);
    expect(r.text).toContain("withMeId");
  });

  it("transfer method: pending with a session, then done", async () => {
    const hub = new FakeHub();
    const owner = (await (await Secp256k1HdWallet.generate(12, { prefix: "me" })).getAccounts())[0]!.address;
    const evm = Wallet.createRandom().address;
    hub.setMeId(owner, { did: "did:me:pass", sub_account: evm });
    const { callTool } = await connect({ fetch: signers(hub), env: { SHIPYARD_SIGNERS: URLS.join(",") } });
    const first = await callTool("attest", { address: owner, subject: evm, method: "transfer" });
    expect(first.isError).toBe(false);
    expect(first.data.pending).toBe(true);
    expect(first.text).toContain(first.data.transfer.memo);
    expect(first.text).not.toContain("doctor");
    const t = first.data.transfer;
    hub.addTransfer(owner, t.to, BigInt(t.amountUmec), t.memo, Math.floor(Date.now() / 1000));
    const second = await callTool("attest", { address: owner, subject: evm, method: "transfer", session: first.data.session });
    expect(second.data.attestation.subject).toBe(evm);
  });

  it("explains a missing ME ID", async () => {
    const user = Wallet.createRandom();
    const { callTool } = await connect({ fetch: signers(new FakeHub()), env: { SHIPYARD_SIGNERS: URLS.join(","), SHIPYARD_EVM_KEY: user.privateKey } });
    const r = await callTool("attest", { address: user.address });
    expect(r.isError).toBe(true);
    expect(r.text).toContain("NO_ME_ID");
  });
});

describe("doctor", () => {
  it("returns cause, fix and sources", async () => {
    let asked: unknown;
    const { callTool } = await connect({
      doctor: async (q) => {
        asked = q;
        return { rule: "DECIMALS", cause: "MEC has 8 decimals", fix: ["Use mecToUmec"], sources: ["docs/project-spec.md"], known: true };
      },
    });
    const r = await callTool("doctor", { error: "insufficient funds: 1000000000000000000umec" });
    expect(asked).toEqual({ error: "insufficient funds: 1000000000000000000umec", path: undefined });
    expect(r.text).toBe("Cause: MEC has 8 decimals [DECIMALS]\n1. Use mecToUmec\nSources: docs/project-spec.md");
  });

  it("says when it is not sure, and when it is not configured", async () => {
    const unsure = await (await connect({ doctor: async () => ({ cause: "unknown", fix: [], sources: [], known: false }) })).callTool("doctor", { error: "weird" });
    expect(unsure.text).toContain("not sure");
    const none = await (await connect()).callTool("doctor", { error: "x" });
    expect(none.data.error.code).toBe("DOCTOR_UNAVAILABLE");
    expect((await (await connect()).callTool("doctor", {})).data.error.code).toBe("INPUT");
  });
});
