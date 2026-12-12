import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JsonRpcProvider, Wallet } from "ethers";
import { deploy, type CosmWasmDeployer, type Deployers } from "../src/commands/deploy.ts";
import { run } from "../src/main.ts";
import { MAINNET } from "@shipyard-me/sdk";
import { ctx, fakeRunner, mockFetch, tempDir } from "./helpers.ts";

const REGISTRY_ARTIFACT = fileURLToPath(new URL("../../../contracts/solidity/out/MeIdRegistry.sol/MeIdRegistry.json", import.meta.url));
const ANVIL = process.env.ANVIL_BIN ?? "anvil";
const KEY = "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6"; // Anvil #3, test only

function foundryProject(): string {
  const d = tempDir();
  writeFileSync(join(d, "foundry.toml"), "[profile.default]\n");
  if (existsSync(REGISTRY_ARTIFACT)) {
    mkdirSync(join(d, "out", "MeIdRegistry.sol"), { recursive: true });
    copyFileSync(REGISTRY_ARTIFACT, join(d, "out", "MeIdRegistry.sol", "MeIdRegistry.json"));
  }
  return d;
}

function cosmwasmProject(): string {
  const d = tempDir();
  writeFileSync(join(d, "Cargo.toml"), '[package]\nname = "x"\n[dependencies]\ncosmwasm-std = "1.5"\n');
  return d;
}

/** cargo/npx fakes that leave a built wasm behind, like the real toolchain. */
function cosmRunner(d: string, codes: Record<string, number> = {}) {
  return fakeRunner(codes, (cmd, args) => {
    if (cmd === "cargo" && args[0] === "build") {
      const rel = join(d, "target", "wasm32-unknown-unknown", "release");
      mkdirSync(rel, { recursive: true });
      writeFileSync(join(rel, "me_escrow.wasm"), Buffer.from([0, 97, 115, 109]));
    }
    if (cmd === "npx") writeFileSync(args[args.length - 1]!, Buffer.from([0, 97, 115, 109]));
  });
}

function fakeCosm(chainId = "mechain_400-1") {
  const sent: string[] = [];
  const client: CosmWasmDeployer = {
    address: "me1deployer",
    chainId: async () => chainId,
    upload: async (wasm) => {
      sent.push(`upload ${wasm.length}`);
      return { codeId: 42, txHash: "C0DE".repeat(16) };
    },
    instantiate: async (codeId, msg, label) => {
      sent.push(`instantiate ${codeId} ${JSON.stringify(msg)} ${label}`);
      return { address: "me1contract", txHash: "1A57".repeat(16) };
    },
  };
  return { deployers: { cosmwasm: async () => client } satisfies Deployers, sent };
}

describe("shipyard deploy refusals (CLI-04)", () => {
  it("refuses mainnet before doing anything", async () => {
    const r = fakeRunner();
    const viaFlag = await run(["deploy", "--network", "mainnet", "--json"], ctx({ cwd: foundryProject(), run: r.run }));
    expect(JSON.parse(viaFlag.stdout).error.code).toBe("REFUSED_MAINNET");
    await expect(deploy(ctx({ cwd: foundryProject(), net: MAINNET }))).rejects.toMatchObject({ code: "REFUSED_MAINNET" });
    expect(r.calls).toEqual([]);
  });

  it("refuses when tests fail, and never compiles or sends", async () => {
    const d = cosmwasmProject();
    const r = cosmRunner(d, { "cargo test": 1 });
    const { deployers, sent } = fakeCosm();
    await expect(deploy(ctx({ cwd: d, run: r.run, env: { SHIPYARD_MNEMONIC: "x" } }), { args: "{}", yes: true }, deployers)).rejects.toMatchObject({
      code: "REFUSED_TESTS_FAILED",
    });
    expect(r.calls).toEqual(["cargo test"]);
    expect(sent).toEqual([]);
  });

  it("refuses without confirmation, and cancels when the user says no", async () => {
    const d = cosmwasmProject();
    const { deployers, sent } = fakeCosm();
    const env = { SHIPYARD_MNEMONIC: "x" };
    await expect(deploy(ctx({ cwd: d, run: cosmRunner(d).run, env }), { args: "{}" }, deployers)).rejects.toMatchObject({ code: "REFUSED_NO_CONFIRM" });
    let asked = "";
    const no = await deploy(ctx({ cwd: d, run: cosmRunner(d).run, env, confirm: async (q) => ((asked = q), false) }), { args: "{}" }, deployers);
    expect(asked).toBe("Deploy now?");
    expect(no.ok).toBe(false);
    expect(sent).toEqual([]);
    expect(existsSync(join(d, "deployments.json"))).toBe(false);
  });

  it("refuses a node that is not ME testnet", async () => {
    const d = cosmwasmProject();
    const { deployers } = fakeCosm("me-chain");
    await expect(deploy(ctx({ cwd: d, run: cosmRunner(d).run, env: { SHIPYARD_MNEMONIC: "x" } }), { args: "{}", yes: true }, deployers)).rejects.toMatchObject({
      code: "REFUSED_CHAIN",
    });
    const evm: Deployers = { evm: () => ({ getNetwork: async () => ({ chainId: 1n }) }) as unknown as JsonRpcProvider };
    await expect(deploy(ctx({ cwd: foundryProject(), env: { SHIPYARD_EVM_KEY: KEY } }), { contract: "MeIdRegistry", yes: true }, evm)).rejects.toMatchObject({
      code: "REFUSED_CHAIN",
    });
  });

  it("needs keys, a contract and JSON args", async () => {
    const d = cosmwasmProject();
    const { deployers } = fakeCosm();
    await expect(deploy(ctx({ cwd: d, run: cosmRunner(d).run }), { args: "{}" }, deployers)).rejects.toMatchObject({ code: "NO_KEY" });
    await expect(deploy(ctx({ cwd: d, run: cosmRunner(d).run, env: { SHIPYARD_MNEMONIC: "x" } }), { args: "nope" }, deployers)).rejects.toMatchObject({ code: "INPUT" });
    await expect(deploy(ctx({ cwd: d, run: cosmRunner(d).run, env: { SHIPYARD_MNEMONIC: "x" } }), { args: "[]" }, deployers)).rejects.toMatchObject({ code: "INPUT" });
    await expect(deploy(ctx({ cwd: d, run: cosmRunner(d).run, env: { SHIPYARD_MNEMONIC: "x" } }), { args: "{}", contract: "other" }, deployers)).rejects.toMatchObject({ code: "INPUT" });
    await expect(deploy(ctx({ cwd: foundryProject() }), {})).rejects.toMatchObject({ code: "INPUT" });
    await expect(deploy(ctx({ cwd: foundryProject() }), { contract: "MeIdRegistry" })).rejects.toMatchObject({ code: "NO_KEY" });
  });
});

describe("shipyard deploy CosmWasm", () => {
  it("uploads, instantiates and appends to deployments.json", async () => {
    const d = cosmwasmProject();
    const { deployers, sent } = fakeCosm();
    const out = await deploy(
      ctx({ cwd: d, run: cosmRunner(d).run, env: { SHIPYARD_MNEMONIC: "x" } }),
      { contract: "me-escrow", args: '{"min_level":"one"}', yes: true },
      deployers,
    );
    expect(sent).toEqual(["upload 4", 'instantiate 42 {"min_level":"one"} me_escrow via shipyard']);
    expect(out.json).toMatchObject({ deployed: true, name: "me_escrow", address: "me1contract", codeId: 42, chainId: "mechain_400-1" });
    await deploy(ctx({ cwd: d, run: cosmRunner(d).run, env: { SHIPYARD_MNEMONIC: "x" } }), { args: "{}", yes: true }, deployers);
    const file = JSON.parse(readFileSync(join(d, "deployments.json"), "utf8"));
    expect(file.deployments).toHaveLength(2);
    expect(file.deployments[0].explorer).toBe(`https://www.explorer-testnet.me/en-US/transactions/${"1A57".repeat(16)}?netType=hub`);
  });
});

const haveAnvil = spawnSync(ANVIL, ["--version"]).status === 0 && existsSync(REGISTRY_ARTIFACT);
if (process.env.CI && !haveAnvil) throw new Error("CI must run the Solidity deploy test: install Foundry and run forge build first");

describe.skipIf(!haveAnvil)("shipyard deploy Solidity on Anvil (chain 400)", () => {
  let anvil: ChildProcess;
  const port = 19545 + Math.floor(Math.random() * 1000);
  const rpc = `http://127.0.0.1:${port}`;

  beforeAll(async () => {
    anvil = spawn(ANVIL, ["--chain-id", "400", "--port", String(port), "--silent"]);
    const p = new JsonRpcProvider(rpc, 400, { staticNetwork: true });
    for (let i = 0; i < 100; i++) {
      try {
        await p.getBlockNumber();
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 100));
      }
    }
  }, 30_000);
  afterAll(() => anvil?.kill());

  it("deploys the registry with constructor args and records it", async () => {
    const d = foundryProject();
    const attesters = [Wallet.createRandom(), Wallet.createRandom(), Wallet.createRandom()].map((w) => w.address);
    const r = fakeRunner();
    const res = await run(
      ["deploy", "--contract", "MeIdRegistry", "--args", JSON.stringify([attesters, 2]), "--rpc", rpc, "--yes", "--json"],
      ctx({ cwd: d, run: r.run, env: { SHIPYARD_EVM_KEY: KEY }, fetch: mockFetch({ "/cosmos/tx/v1beta1/txs?events=": { tx_responses: [{ txhash: "C".repeat(64) }] } }) }),
    );
    expect(res.code, res.stdout).toBe(0);
    const out = JSON.parse(res.stdout);
    expect(out).toMatchObject({ deployed: true, kind: "solidity", chainId: 400, name: "MeIdRegistry" });
    // the explorer cannot open 0x hashes: the link uses the Cosmos hash that carried the EVM tx
    expect(out.cosmosTxHash).toBe("C".repeat(64));
    expect(out.explorer).toBe(`https://www.explorer-testnet.me/en-US/transactions/${"C".repeat(64)}?netType=hub`);
    expect(r.calls).toEqual(["forge test", "forge build"]);
    const p = new JsonRpcProvider(rpc, 400, { staticNetwork: true });
    expect(await p.getCode(out.address)).not.toBe("0x");
    const saved = JSON.parse(readFileSync(join(d, "deployments.json"), "utf8")).deployments[0];
    expect(saved).toMatchObject({ address: out.address, txHash: out.txHash, deployer: new Wallet(KEY).address });
  }, 60_000);
});
