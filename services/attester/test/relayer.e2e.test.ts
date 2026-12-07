// End to end on a local EVM: three signers sign, one is down, the relayer submits two signatures
// and the real MeIdRegistry accepts them. Needs `anvil` and `forge build` in contracts/solidity.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Contract, ContractFactory, JsonRpcProvider, Wallet } from "ethers";
import { createApp } from "../src/app.ts";
import { HubClient } from "../src/hub.ts";
import { ATTESTATION_TYPES } from "../src/eip712.ts";
import { Relayer, REGISTRY_ABI } from "../src/relayer.ts";
import { FakeHub, NOW, metamaskRequest, post, testConfig } from "./helpers.ts";
import { TEST_KEYS, sortedWallets } from "./vector.ts";

const ARTIFACT = fileURLToPath(new URL("../../../contracts/solidity/out/MeIdRegistry.sol/MeIdRegistry.json", import.meta.url));
const ANVIL = process.env.ANVIL_BIN ?? "anvil";
const DEPLOYER = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"; // Anvil #0
const RELAYER = "0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a"; // Anvil #4
const PORT = 18545 + Math.floor(Math.random() * 1000);

const haveAnvil = spawnSync(ANVIL, ["--version"]).status === 0;
const ready = haveAnvil && existsSync(ARTIFACT);
if (process.env.CI && !ready) throw new Error("CI must run the relayer e2e test: install Foundry and run forge build first");

describe.skipIf(!ready)("relayer end to end on Anvil (ATT-03)", () => {
  let anvil: ChildProcess;
  let provider: JsonRpcProvider;
  let registry: Contract;
  const hub = new FakeHub();

  beforeAll(async () => {
    anvil = spawn(ANVIL, ["--chain-id", "400", "--port", String(PORT), "--timestamp", String(NOW + 60), "--silent"]);
    provider = new JsonRpcProvider(`http://127.0.0.1:${PORT}`, 400, { staticNetwork: true, pollingInterval: 100, cacheTimeout: -1 });
    for (let i = 0; i < 100; i++) {
      try {
        await provider.getBlockNumber();
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 100));
      }
    }
    const { abi, bytecode } = JSON.parse(readFileSync(ARTIFACT, "utf8"));
    const factory = new ContractFactory(abi, bytecode.object, new Wallet(DEPLOYER, provider));
    const deployed = await factory.deploy(sortedWallets().map((w) => w.address), 2);
    await deployed.waitForDeployment();
    registry = new Contract(await deployed.getAddress(), REGISTRY_ABI, provider);
  }, 30_000);

  /** Polls for the receipt directly instead of relying on ethers' block subscription. */
  async function mined(hash: string) {
    for (let i = 0; i < 200; i++) {
      const r = await provider.getTransactionReceipt(hash);
      if (r) return r;
      await new Promise((res) => setTimeout(res, 100));
    }
    throw new Error(`transaction ${hash} not mined after 20s`);
  }

  afterAll(() => {
    anvil?.kill();
  });

  function apps(relayer: Relayer | null) {
    return TEST_KEYS.map((key) =>
      createApp({
        config: testConfig({ signerKey: key, registry: registry.target as string }),
        hub: new HubClient("https://hub.test", hub.fetch),
        wallet: new Wallet(key),
        relayer,
        log: () => {},
        now: () => NOW * 1000,
      }),
    );
  }

  it("concurrent relays from one wallet never reuse an account nonce", async () => {
    const relayer = new Relayer(RELAYER, provider, 400, registry.target as string);
    const users = [0, 1, 2, 3].map(() => Wallet.createRandom());
    const [a, b] = apps(relayer);
    const proofs = await Promise.all(
      users.map(async (u, i) => {
        hub.setMeId(u.address, { did: `did:me:burst-${i}` });
        const req = await metamaskRequest(u);
        const [r1, r2] = await Promise.all([post(a!, "/attest", req), post(b!, "/attest", req)]);
        return { att: r1.body.attestation, sigs: [r1.body.signature, r2.body.signature] };
      }),
    );
    const sent = await Promise.all(proofs.map((p) => relayer.submit(p.att, p.sigs)));
    await Promise.all(sent.map((s) => mined(s.txHash)));
    for (const u of users) expect(await registry.isVerified!(u.address, 1)).toBe(true);
  }, 60_000);

  it("a proof from 2 of 3 signers is accepted by the registry, with any one signer down", async () => {
    const relayer = new Relayer(RELAYER, provider, 400, registry.target as string);
    for (let down = 0; down < 3; down++) {
      const user = Wallet.createRandom();
      hub.setMeId(user.address, { did: `did:me:user-${down}`, kycLevel: "KYC_LEVEL_TWO" });
      const signers = apps(relayer);
      const req = await metamaskRequest(user);
      const alive = signers.filter((_, i) => i !== down);
      const results = await Promise.all(alive.map((a) => post(a, "/attest", req)));
      // the website sends them in any order, with junk mixed in
      const sigs = [results[1]!.body.signature, "0x1234", results[0]!.body.signature, results[0]!.body.signature];
      const { status, body } = await post(alive[0]!, "/relay", { attestation: results[0]!.body.attestation, signatures: sigs });
      expect(status, JSON.stringify(body)).toBe(200);
      await mined(body.txHash);
      expect(await registry.isVerified!(user.address, 2)).toBe(true);
      expect(Number(await registry.levelOf!(user.address))).toBe(2);
    }
  }, 60_000);

  it("refuses too few signatures and a replayed proof", async () => {
    const relayer = new Relayer(RELAYER, provider, 400, registry.target as string);
    const user = Wallet.createRandom();
    hub.setMeId(user.address, { did: "did:me:replay" });
    const [a, b] = apps(relayer);
    const req = await metamaskRequest(user);
    const r1 = await post(a!, "/attest", req);
    const r2 = await post(b!, "/attest", req);

    await expect(relayer.submit(r1.body.attestation, [r1.body.signature])).rejects.toMatchObject({ code: "TOO_FEW_SIGNATURES" });
    const stranger = await Wallet.createRandom().signTypedData(r1.body.domain, ATTESTATION_TYPES, r1.body.attestation);
    await expect(relayer.submit(r1.body.attestation, [r1.body.signature, stranger])).rejects.toMatchObject({ code: "TOO_FEW_SIGNATURES" });

    const { txHash } = await relayer.submit(r1.body.attestation, [r1.body.signature, r2.body.signature]);
    await mined(txHash);
    await expect(relayer.submit(r1.body.attestation, [r1.body.signature, r2.body.signature])).rejects.toMatchObject({ code: "NONCE_USED" });
    const bad = await post(a!, "/relay", { attestation: r1.body.attestation, signatures: [r1.body.signature, r2.body.signature] });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe("NONCE_USED");
  }, 60_000);

  it("refuses tampered proofs, and surfaces the registry's revert reason before paying gas", async () => {
    const relayer = new Relayer(RELAYER, provider, 400, registry.target as string);
    const user = Wallet.createRandom();
    hub.setMeId(user.address, { did: "did:me:late" });
    const [a, b] = apps(relayer);
    const req = await metamaskRequest(user);
    const r1 = await post(a!, "/attest", req);
    const r2 = await post(b!, "/attest", req);
    const sigs = [r1.body.signature, r2.body.signature];

    // a lifetime the attesters did not sign recovers to strangers
    const tampered = { ...r1.body.attestation, expiresAt: r1.body.attestation.issuedAt + 31 * 86_400 };
    await expect(relayer.submit(tampered, sigs)).rejects.toMatchObject({ code: "TOO_FEW_SIGNATURES" });
    await expect(relayer.submit({ subject: "nope" } as never, [])).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // after the proof expires the registry reverts; the relayer reports it without sending
    await provider.send("evm_increaseTime", [31 * 86_400]);
    await provider.send("evm_mine", []);
    const before = await provider.getTransactionCount(new Wallet(RELAYER).address);
    await expect(relayer.submit(r1.body.attestation, sigs)).rejects.toMatchObject({ code: "SUBMIT_FAILED" });
    expect(await provider.getTransactionCount(new Wallet(RELAYER).address)).toBe(before);
    const viaApi = await post(a!, "/relay", { attestation: r1.body.attestation, signatures: sigs });
    expect(viaApi.status).toBe(502);
  }, 60_000);
});
