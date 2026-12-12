import { describe, expect, it } from "vitest";
import { Wallet } from "ethers";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { keccak_256 } from "@noble/hashes/sha3.js";
import {
  adr36SignBytes,
  ethermintAddress,
  ownershipMessage,
  transferChallenge,
  umecToMec,
  verifyKeplr,
  verifyPersonalSign,
} from "../src/ownership.ts";
import { keplrAccount } from "./helpers.ts";

const NONCE = "0x" + "ab".repeat(32);

describe("MetaMask personal_sign", () => {
  it("accepts the owner's signature and rejects others", async () => {
    const w = Wallet.createRandom();
    const msg = ownershipMessage(w.address, NONCE, 1_790_000_000);
    expect(msg).toContain(`Address: ${w.address}`);
    expect(msg).toContain("2026-09-21T");
    const sig = await w.signMessage(msg);
    expect(verifyPersonalSign(w.address, msg, sig)).toBe(true);
    expect(verifyPersonalSign(Wallet.createRandom().address, msg, sig)).toBe(false);
    expect(verifyPersonalSign(w.address, msg + " ", sig)).toBe(false);
    expect(verifyPersonalSign(w.address, msg, "0xdead")).toBe(false);
  });
});

describe("Keplr signArbitrary (ADR-36)", () => {
  it("builds the sorted amino sign doc CosmJS signs", () => {
    const bytes = new TextDecoder().decode(adr36SignBytes("me1abc", "hi"));
    expect(bytes).toBe(
      '{"account_number":"0","chain_id":"","fee":{"amount":[],"gas":"0"},"memo":"","msgs":[{"type":"sign/MsgSignData","value":{"data":"aGk=","signer":"me1abc"}}],"sequence":"0"}',
    );
  });

  it("accepts a Cosmos secp256k1 signature from the owner", () => {
    const k = keplrAccount();
    const msg = ownershipMessage(k.address, NONCE, 1_790_000_000);
    const { signature, pubKey } = k.sign(msg);
    expect(verifyKeplr(k.address, msg, signature, pubKey)).toBe(true);
    expect(verifyKeplr(k.address, msg + "x", signature, pubKey)).toBe(false);
    expect(verifyKeplr(keplrAccount().address, msg, signature, pubKey)).toBe(false);
    expect(verifyKeplr(k.address, msg, "AAAA", pubKey)).toBe(false);
    expect(verifyKeplr(k.address, msg, signature, "not-base64!")).toBe(false);
  });

  it("accepts an Ethermint eth_secp256k1 signature (keccak)", () => {
    const priv = secp256k1.utils.randomSecretKey();
    const pub = secp256k1.getPublicKey(priv, true);
    const address = ethermintAddress(pub);
    const msg = ownershipMessage(address, NONCE, 1_790_000_000);
    const sig = secp256k1.sign(keccak_256(adr36SignBytes(address, msg)), priv, { prehash: false });
    expect(verifyKeplr(address, msg, Buffer.from(sig).toString("base64"), Buffer.from(pub).toString("base64"))).toBe(true);
  });
});

describe("ME Pass micro-transfer challenge", () => {
  it("is deterministic, tiny and bound to the request", () => {
        const addr = Wallet.createRandom().address;
    const c1 = transferChallenge(addr, NONCE, 1_790_000_000);
    const c2 = transferChallenge(addr, NONCE.toUpperCase().replace("0X", "0x"), 1_790_000_000);
    expect(c1).toEqual(c2);
    expect(c1.memo).toMatch(/^SY-[0-9A-F]{10}$/);
    expect(c1.amountUmec >= 10_000n && c1.amountUmec < 100_000n).toBe(true);
    expect(c1.expiresAt).toBe(1_790_000_600);
    expect(transferChallenge(addr, NONCE, 1_790_000_001).memo).not.toBe(c1.memo);
    expect(transferChallenge(Wallet.createRandom().address, NONCE, 1_790_000_000).memo).not.toBe(c1.memo);
  });

  it("formats umec with 8 decimals", () => {
    expect(umecToMec(12_345n)).toBe("0.00012345");
    expect(umecToMec(100_000_000n)).toBe("1.00000000");
  });
});
