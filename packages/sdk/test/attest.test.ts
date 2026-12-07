// Drives the real attester app (services/attester) through the SDK client, with ME Hub faked.
import { describe, expect, it } from "vitest";
import { Wallet, recoverAddress } from "ethers";
import { AttestClient, AttestError } from "../src/index.ts";
import { FakeHub, NOW, signerApps } from "../../../services/attester/test/helpers.ts";
import { ownershipMessage } from "../../../services/attester/src/ownership.ts";
import { attestationDigest } from "../../../services/attester/src/eip712.ts";

const URLS = ["https://s0.test", "https://s1.test", "https://s2.test"];

/** fetch that sends each signer URL to its in-process Hono app; `down` hosts refuse. */
function routed(apps: { request: (u: string, i?: RequestInit) => Response | Promise<Response> }[], down: Set<number> = new Set()) {
  return (async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const i = URLS.findIndex((u) => new URL(u).host === url.host);
    if (i < 0 || down.has(i)) throw new TypeError("fetch failed");
    const { signal: _signal, ...rest } = init ?? {};
    return apps[i]!.request(url.pathname + url.search, rest);
  }) as typeof fetch;
}

async function signedRequest(user: Wallet | ReturnType<typeof Wallet.createRandom>) {
  const { nonce } = AttestClient.session();
  const issuedAt = NOW - 5;
  return {
    address: user.address,
    nonce,
    issuedAt,
    proof: { type: "personal_sign" as const, signature: await user.signMessage(ownershipMessage(user.address, nonce, issuedAt)) },
  };
}

describe("AttestClient against three real signer apps", () => {
  it("collects 2 of 3 sorted signatures, with any one signer down", async () => {
    const hub = new FakeHub();
    const user = Wallet.createRandom();
    hub.setMeId(user.address, { did: "did:me:sdk", kycLevel: 2 });
    const apps = signerApps(hub);
    for (const down of [0, 1, 2]) {
      const client = new AttestClient(URLS, { fetch: routed(apps, new Set([down])) });
      const res = await client.attest(await signedRequest(user));
      expect(res.signatures).toHaveLength(2);
      expect(res.failures).toMatchObject([{ url: URLS[down], code: "UNREACHABLE" }]);
      expect(BigInt(res.signers[0]!) < BigInt(res.signers[1]!)).toBe(true);
      const digest = attestationDigest({ name: "Shipyard MeIdRegistry", version: "1", chainId: 400, verifyingContract: "0x00000000000000000000000000000000000E1D01" }, res.attestation);
      expect(res.signatures.map((s) => recoverAddress(digest, s))).toEqual(res.signers);
    }
  });

  it("returns all three when all are up", async () => {
    const hub = new FakeHub();
    const user = Wallet.createRandom();
    hub.setMeId(user.address, { did: "did:me:sdk" });
    const client = new AttestClient(URLS, { fetch: routed(signerApps(hub)) });
    const res = await client.attest(await signedRequest(user));
    expect(res.signatures).toHaveLength(3);
    expect(res.failures).toHaveLength(0);
  });

  it("explains a refusal with the signers' error code", async () => {
    const hub = new FakeHub();
    const client = new AttestClient(URLS, { fetch: routed(signerApps(hub)) });
    const err = await client.attest(await signedRequest(Wallet.createRandom())).catch((e) => e);
    expect(err).toBeInstanceOf(AttestError);
    expect(err.message).toMatch(/0 of 3 signers agreed, need 2: NO_ME_ID/);
    expect(err.failures.map((f: { code: string }) => f.code)).toEqual(["NO_ME_ID", "NO_ME_ID", "NO_ME_ID"]);
  });

  it("fails when two signers are down", async () => {
    const hub = new FakeHub();
    const user = Wallet.createRandom();
    hub.setMeId(user.address, { did: "did:me:sdk" });
    const client = new AttestClient(URLS, { fetch: routed(signerApps(hub), new Set([0, 2])) });
    await expect(client.attest(await signedRequest(user))).rejects.toThrow(/1 of 3 signers agreed/);
  });

  it("reads health and the challenge", async () => {
    const hub = new FakeHub();
    const apps = signerApps(hub);
    const client = new AttestClient(URLS, { fetch: routed(apps, new Set([1])) });
    const h = await client.health();
    expect(h.map((x) => x.up)).toEqual([true, false, true]);
    expect(h[0]!.signer).toMatch(/^0x/);
    const user = Wallet.createRandom();
    const ch = await new AttestClient([URLS[1]!, URLS[0]!], { fetch: routed(apps, new Set([1])) }).challenge(user.address, "0x" + "11".repeat(32), NOW);
    expect(ch.message).toContain(user.address);
    expect(ch.transfer?.memo).toMatch(/^SY-/);
  });

  it("relay reports the relayer's error", async () => {
    const hub = new FakeHub();
    const client = new AttestClient(URLS, { fetch: routed(signerApps(hub)) });
    await expect(client.relay({ attestation: {} as never, signatures: [] })).rejects.toThrow(/RELAY_DISABLED/);
    expect(() => new AttestClient([])).toThrow();
    expect(AttestClient.session(1_000_000).issuedAt).toBe(995);
  });
});
