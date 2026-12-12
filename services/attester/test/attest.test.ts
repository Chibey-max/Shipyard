import { describe, expect, it } from "vitest";
import { Wallet, recoverAddress } from "ethers";
import { toMe1 } from "../src/address.ts";
import { didHash } from "../src/eip712.ts";
import { ownershipMessage, transferChallenge } from "../src/ownership.ts";
import { FakeHub, NOW, TRANSFER_TO, keplrAccount, metamaskRequest, newNonce, post, signerApps } from "./helpers.ts";

describe("POST /attest with MetaMask (ATT-01, ATT-02)", () => {
  it("signs a 30-day EIP-712 proof for an active ME ID", async () => {
    const hub = new FakeHub();
    const user = Wallet.createRandom();
    hub.setMeId(user.address, { did: "did:me:user", kycLevel: "KYC_LEVEL_TWO" });
    const [app] = signerApps(hub);
    const req = await metamaskRequest(user, { minLevel: 2 });
    const { status, body } = await post(app!, "/attest", req);
    expect(status).toBe(200);
    expect(body.attestation).toEqual({
      subject: user.address,
      didHash: didHash("did:me:user"),
      kycLevel: 2,
      issuedAt: req.issuedAt,
      expiresAt: req.issuedAt + 30 * 86_400,
      nonce: req.nonce,
    });
    expect(body.domain).toMatchObject({ name: "Shipyard MeIdRegistry", version: "1", chainId: 400 });
    expect(recoverAddress(body.digest, body.signature)).toBe(body.signer);
    expect(JSON.stringify(body)).not.toContain("did:me:user"); // only the hash leaves the attester
  });

  it("three signers sign the same statement; any two make a valid proof (ATT-03)", async () => {
    const hub = new FakeHub();
    const user = Wallet.createRandom();
    hub.setMeId(user.address, { did: "did:me:user" });
    const apps = signerApps(hub);
    const req = await metamaskRequest(user);
    const results = await Promise.all(apps.map((a) => post(a, "/attest", req)));
    const digests = new Set(results.map((r) => r.body.digest));
    expect(digests.size).toBe(1);
    const signers = results.map((r) => recoverAddress(r.body.digest, r.body.signature));
    expect(new Set(signers).size).toBe(3);
    // kill any one signer: the other two still give 2 distinct attester signatures
    for (let down = 0; down < 3; down++) {
      const alive = results.filter((_, i) => i !== down).map((r) => recoverAddress(r.body.digest, r.body.signature));
      expect(new Set(alive).size).toBe(2);
    }
  });

  it("accepts a sub-account when the main me1 address is named", async () => {
    const hub = new FakeHub();
    const sub = Wallet.createRandom();
    const main = toMe1(Wallet.createRandom().address);
    hub.setMeId(main, { did: "did:me:main", sub_account: sub.address.toLowerCase() });
    const [app] = signerApps(hub);
    const ok = await post(app!, "/attest", await metamaskRequest(sub, { main }));
    expect(ok.status).toBe(200);
    expect(ok.body.attestation.subject).toBe(sub.address);

    // without the main address, the sub-account alone has no ME ID (docs/findings.md, section 2)
    const missing = await post(app!, "/attest", await metamaskRequest(sub));
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("NO_ME_ID");

    // naming someone else's main address does not work
    const other = toMe1(Wallet.createRandom().address);
    hub.setMeId(other, { did: "did:me:other" });
    const stolen = await post(app!, "/attest", await metamaskRequest(sub, { main: other }));
    expect(stolen.status).toBe(403);
    expect(stolen.body.error.code).toBe("NOT_LINKED");
  });

  it("refuses an invalid signature", async () => {
    const hub = new FakeHub();
    const user = Wallet.createRandom();
    hub.setMeId(user.address, { did: "did:me:user" });
    const [app] = signerApps(hub);
    const req = await metamaskRequest(user);
    req.nonce = newNonce(); // signature was over a different nonce
    const { status, body } = await post(app!, "/attest", req);
    expect(status).toBe(401);
    expect(body.error.code).toBe("PROOF_INVALID");
  });
});

describe("POST /attest with Keplr", () => {
  it("vouches for the linked EVM sub-account", async () => {
    const hub = new FakeHub();
    const k = keplrAccount();
    const evm = Wallet.createRandom().address;
    hub.setMeId(k.address, { did: "did:me:k", sub_account: evm });
    const [app] = signerApps(hub);
    const nonce = newNonce();
    const issuedAt = NOW - 5;
    const proof = { type: "keplr", ...k.sign(ownershipMessage(k.address, nonce, issuedAt)) };
    const ok = await post(app!, "/attest", { address: k.address, subject: evm, nonce, issuedAt, proof });
    expect(ok.status).toBe(200);
    expect(ok.body.attestation.subject).toBe(evm);

    const unlinked = await post(app!, "/attest", { address: k.address, subject: Wallet.createRandom().address, nonce, issuedAt, proof });
    expect(unlinked.status).toBe(403);
    expect(unlinked.body.error.code).toBe("NOT_LINKED");
  });
});

describe("POST /attest with an ME Pass micro-transfer", () => {
  it("waits for the transfer, then signs", async () => {
    const hub = new FakeHub();
    const owner = toMe1(Wallet.createRandom().address);
    const evm = Wallet.createRandom().address;
    hub.setMeId(owner, { did: "did:me:pass", sub_account: evm });
    const [app] = signerApps(hub);
    const nonce = newNonce();
    const issuedAt = NOW - 60;
    const req = { address: owner, subject: evm, nonce, issuedAt, proof: { type: "transfer" } };

    const pending = await post(app!, "/attest", req);
    expect(pending.status).toBe(404);
    expect(pending.body.error).toMatchObject({ code: "TRANSFER_NOT_SEEN", expiresAt: issuedAt + 600, expired: false });

    const ch = await (await app!.request(`/challenge?address=${owner}&nonce=${nonce}&issuedAt=${issuedAt}`)).json();
    expect(ch.transfer.to).toBe(TRANSFER_TO);
    expect(ch.transfer.amountMec).toMatch(/^0\.000\d{5}$/);
    const c = transferChallenge(owner, nonce, issuedAt);
    expect(ch.transfer).toMatchObject({ memo: c.memo, amountUmec: c.amountUmec.toString() });

    hub.addTransfer(owner, TRANSFER_TO, c.amountUmec, c.memo, issuedAt + 30);
    const done = await post(app!, "/attest", req);
    expect(done.status).toBe(200);
    expect(done.body.txHash).toMatch(/^[0-9A-F]{64}$/);
    expect(done.body.attestation.subject).toBe(evm);
  });

  it("is refused when the signer has no transfer address", async () => {
    const hub = new FakeHub();
    const [app] = signerApps(hub, { transferAddress: null });
    const owner = toMe1(Wallet.createRandom().address);
    const r = await post(app!, "/attest", { address: owner, subject: Wallet.createRandom().address, nonce: newNonce(), issuedAt: NOW, proof: { type: "transfer" } });
    expect(r.body.error.code).toBe("TRANSFER_DISABLED");
    const ch = await (await app!.request(`/challenge?address=${owner}&nonce=${newNonce()}&issuedAt=${NOW}`)).json();
    expect(ch.transfer).toBeNull();
  });
});

describe("ME ID checks", () => {
  const cases: [string, Parameters<FakeHub["setMeId"]>[1] | null, number, string][] = [
    ["no ME ID", null, 404, "NO_ME_ID"],
    ["inactive", { did: "d", status: "DID_STATUS_INACTIVE", kycLevel: "KYC_LEVEL_TWO" }, 403, "INACTIVE"],
    ["level too low", { did: "d", kycLevel: "KYC_LEVEL_ONE" }, 403, "LEVEL_TOO_LOW"],
  ];
  for (const [name, id, status, code] of cases) {
    it(`refuses: ${name}`, async () => {
      const hub = new FakeHub();
      const user = Wallet.createRandom();
      if (id) hub.setMeId(user.address, id);
      const [app] = signerApps(hub);
      const r = await post(app!, "/attest", await metamaskRequest(user, { minLevel: 2 }));
      expect(r.status).toBe(status);
      expect(r.body.error.code).toBe(code);
      expect(r.body.signature).toBeUndefined();
    });
  }

  it("reports have and need for a low level", async () => {
    const hub = new FakeHub();
    const user = Wallet.createRandom();
    hub.setMeId(user.address, { did: "d", kycLevel: 1 });
    const [app] = signerApps(hub);
    const r = await post(app!, "/attest", await metamaskRequest(user, { minLevel: 2 }));
    expect(r.body.error).toMatchObject({ have: 1, need: 2 });
  });

  it("a hub failure is an error, never a signature", async () => {
    const hub = new FakeHub();
    hub.down = true;
    const [app] = signerApps(hub);
    const r = await post(app!, "/attest", await metamaskRequest(Wallet.createRandom()));
    expect(r.status).toBe(502);
    expect(r.body.error.code).toBe("HUB_ERROR");
  });
});

describe("request validation", () => {
  it("rejects malformed and stale requests", async () => {
    const hub = new FakeHub();
    const [app] = signerApps(hub);
    const user = Wallet.createRandom();
    const good = await metamaskRequest(user);
    const bad: [Record<string, unknown>, string][] = [
      [{ ...good, address: "nope" }, "BAD_REQUEST"],
      [{ ...good, nonce: "0x12" }, "BAD_REQUEST"],
      [{ ...good, issuedAt: "soon" }, "BAD_REQUEST"],
      [{ ...good, minLevel: 9 }, "BAD_REQUEST"],
      [{ ...good, subject: "me1abc" }, "BAD_REQUEST"],
      [{ ...good, main: "0x00" }, "BAD_REQUEST"],
      [{ ...good, proof: undefined }, "BAD_REQUEST"],
      [{ ...good, proof: { type: "carrier-pigeon" } }, "BAD_REQUEST"],
      [{ ...good, proof: { type: "personal_sign" } }, "BAD_REQUEST"],
      [{ ...good, proof: { type: "keplr", signature: "x", pubKey: "y" } }, "BAD_REQUEST"],
      [{ ...good, proof: { type: "transfer" } }, "BAD_REQUEST"],
      [{ ...good, address: toMe1(user.address), subject: undefined, proof: { type: "transfer" } }, "BAD_REQUEST"],
      [{ ...good, address: toMe1(user.address), proof: { type: "keplr" } }, "BAD_REQUEST"],
      [{ ...good, issuedAt: NOW + 10 }, "STALE_REQUEST"],
      [{ ...good, issuedAt: NOW - 901 }, "STALE_REQUEST"],
    ];
    for (const [body, code] of bad) {
      const r = await post(app!, "/attest", body);
      expect(r.status, JSON.stringify(body)).toBe(400);
      expect(r.body.error.code).toBe(code);
    }
    const notJson = await app!.request("/attest", { method: "POST", body: "{" });
    expect(notJson.status).toBe(400);
    const ch = await app!.request("/challenge?address=x");
    expect(ch.status).toBe(400);
  });
});
