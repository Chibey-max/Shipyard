import { describe, expect, it } from "vitest";
import { Wallet } from "ethers";
import { createApp } from "../src/app.ts";
import { loadConfig } from "../src/config.ts";
import { HubClient } from "../src/hub.ts";
import { createLogger } from "../src/log.ts";
import { RateLimiter } from "../src/ratelimit.ts";
import { FakeHub, NOW, metamaskRequest, post, signerApps, testConfig } from "./helpers.ts";
import { TEST_KEYS } from "./vector.ts";

describe("GET /health (ATT-05)", () => {
  it("reports signer identity without touching the hub", async () => {
    const hub = new FakeHub();
    const [app] = signerApps(hub);
    const res = await app!.request("/health");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, signer: new Wallet(TEST_KEYS[0]).address, chainId: 400, hub: "not checked", relayer: null });
    expect(hub.calls).toHaveLength(0);
  });

  it("deep check returns 503 when the hub is down, so the website shows 'signer down'", async () => {
    const hub = new FakeHub();
    const [app] = signerApps(hub);
    expect((await app!.request("/health?deep=1")).status).toBe(200);
    hub.down = true;
    const res = await app!.request("/health?deep=1");
    expect(res.status).toBe(503);
    expect((await res.json()).hub).toBe("down");
  });
});

describe("rate limits and logs (ATT-04)", () => {
  it("load test: 100 requests from one IP stay within the per-IP limit", async () => {
    const hub = new FakeHub();
    const [app] = signerApps(hub, { rateLimit: { perIpPerMinute: 30, perAddressPerMinute: 1000 } });
    const statuses: number[] = [];
    for (let i = 0; i < 100; i++) {
      const r = await post(app!, "/attest", await metamaskRequest(Wallet.createRandom()), { "x-forwarded-for": "203.0.113.7" });
      statuses.push(r.status);
    }
    expect(statuses.filter((s) => s === 429)).toHaveLength(70);
    expect(statuses.slice(0, 30).every((s) => s === 404)).toBe(true); // reached the hub: no ME ID
    expect(hub.calls.length).toBe(30);
  }, 30_000); // 100 signed requests; slow when the whole workspace tests in parallel

  it("limits one address across many IPs", async () => {
    const hub = new FakeHub();
    const [app] = signerApps(hub, { rateLimit: { perIpPerMinute: 1000, perAddressPerMinute: 10 } });
    const user = Wallet.createRandom();
    let limited = 0;
    for (let i = 0; i < 20; i++) {
      const res = await app!.request("/attest", {
        method: "POST",
        headers: { "content-type": "application/json", "cf-connecting-ip": `198.51.100.${i}` },
        body: JSON.stringify(await metamaskRequest(user)),
      });
      if (res.status === 429) {
        limited++;
        expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
      }
    }
    expect(limited).toBe(10);
  });

  it("windows reset after a minute", () => {
    let t = 0;
    const rl = new RateLimiter(2, 60_000, () => t);
    expect([rl.hit("a"), rl.hit("a"), rl.hit("a")]).toEqual([0, 0, 60]);
    t = 60_000;
    expect(rl.hit("a")).toBe(0);
  });

  it("logs only addresses, tx hashes and outcome codes", async () => {
    const hub = new FakeHub();
    const user = Wallet.createRandom();
    hub.setMeId(user.address, { did: "did:me:secret-person" });
    const logs: string[] = [];
    const [app] = signerApps(hub, {}, logs);
    const req = await metamaskRequest(user);
    await post(app!, "/attest", req, { "x-forwarded-for": "203.0.113.9" });
    await post(app!, "/attest", { ...req, minLevel: 5 }, { "x-forwarded-for": "203.0.113.9" });
    const all = logs.join("\n");
    expect(all).toContain(user.address);
    expect(all).not.toContain("203.0.113.9");
    expect(all).not.toContain("did:me:secret-person");
    expect(all).not.toContain(req.proof.signature);

    const lines: string[] = [];
    createLogger((l) => lines.push(l))("x", { address: "me1a", ip: "1.2.3.4", did: "did:me:x", txHash: "AB" });
    const parsed = JSON.parse(lines[0]!);
    expect(parsed).toMatchObject({ event: "x", address: "me1a", txHash: "AB" });
    expect(parsed.ip).toBeUndefined();
    expect(parsed.did).toBeUndefined();
  });
});

describe("config", () => {
  const base = { SIGNER_PRIVATE_KEY: TEST_KEYS[0], REGISTRY_ADDRESS: "0x00000000000000000000000000000000000E1D01" };

  it("defaults to ME testnet", () => {
    const c = loadConfig(base);
    expect(c).toMatchObject({ chainId: 400, hubRest: "https://beta-hub-1317.explorer-testnet.me", proofTtlSeconds: 2_592_000 });
    expect(c.transferAddress).toBeNull();
    expect(c.relayerKey).toBeNull();
  });

  it("refuses missing keys, bad addresses and non-testnet chains", () => {
    expect(() => loadConfig({ REGISTRY_ADDRESS: base.REGISTRY_ADDRESS })).toThrow(/SIGNER_PRIVATE_KEY/);
    expect(() => loadConfig({ ...base, REGISTRY_ADDRESS: "me1x" })).toThrow(/REGISTRY_ADDRESS/);
    expect(() => loadConfig({ ...base, TRANSFER_ADDRESS: "0x1" })).toThrow(/TRANSFER_ADDRESS/);
    expect(() => loadConfig({ ...base, CHAIN_ID: "1" })).toThrow(/not ME testnet/);
  });
});

describe("POST /relay", () => {
  it("is off unless a relayer key is configured", async () => {
    const app = createApp({
      config: testConfig(),
      hub: new HubClient("https://hub.test", new FakeHub().fetch),
      wallet: new Wallet(TEST_KEYS[0]),
      log: () => {},
      now: () => NOW * 1000,
    });
    const r = await post(app, "/relay", {});
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe("RELAY_DISABLED");
  });
});
