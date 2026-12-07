import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Wallet, recoverAddress } from "ethers";
import {
  attestationDigest,
  attestationStructHash,
  domainSeparator,
  registryDomain,
  signRevoke,
  signRotate,
} from "../src/eip712.ts";
import { buildVector } from "./vector.ts";

const committed = JSON.parse(
  readFileSync(new URL("../../../contracts/solidity/test/vectors/attestation.json", import.meta.url), "utf8"),
);

describe("EIP-712 cross-test with MeIdRegistry (SOL-01)", () => {
  it("matches the vector the Foundry CrossTest checks against the contract", async () => {
    // Regenerate from code and compare to the committed file the contract test reads.
    expect(await buildVector()).toEqual(committed);
  });

  it("computes domain separator, struct hash and digest", () => {
    const domain = registryDomain(committed.chainId, committed.registry);
    expect(domainSeparator(domain)).toBe(committed.domainSeparator);
    expect(attestationStructHash(committed.attestation)).toBe(committed.structHash);
    expect(attestationDigest(domain, committed.attestation)).toBe(committed.digest);
  });

  it("signatures recover to the listed attesters, in ascending order", () => {
    const signers = committed.signatures.map((s: string) => recoverAddress(committed.digest, s));
    expect(signers).toEqual(committed.attesters.slice(0, 2));
    expect(BigInt(signers[0]) < BigInt(signers[1])).toBe(true);
  });

  it("binds the chain ID and registry address", () => {
    const other = attestationDigest(registryDomain(1, committed.registry), committed.attestation);
    const otherRegistry = attestationDigest(registryDomain(400, "0x0000000000000000000000000000000000000001"), committed.attestation);
    expect(other).not.toBe(committed.digest);
    expect(otherRegistry).not.toBe(committed.digest);
  });

  it("signs revoke and rotate structs", async () => {
    const w = Wallet.createRandom();
    const domain = registryDomain(400, committed.registry);
    expect(await signRevoke(w, domain, committed.attestation.subject, "0x01")).toMatch(/^0x[0-9a-f]{130}$/);
    expect(await signRotate(w, domain, w.address, committed.attestation.subject, "0x02")).toMatch(/^0x[0-9a-f]{130}$/);
  });
});
