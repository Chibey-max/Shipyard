import { describe, expect, it } from "vitest";
import { describeMeId, isDidNotFound, meetsLevel, readMeId, TESTNET } from "../src/index.ts";
import { mockFetch } from "./mockfetch.ts";

const ADDR = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const info = (o: Record<string, unknown>) => ({ "/metaearth/did/did": { info: { did: "did:me:1", address: "me1x", ...o } } });

describe("readMeId", () => {
  it("reads an active ME ID", async () => {
    const id = await readMeId(ADDR, TESTNET, { fetch: mockFetch(info({ status: "DID_STATUS_ACTIVE", kycLevel: "KYC_LEVEL_TWO", sub_account: "0xabc" })) });
    expect(id).toMatchObject({ status: "active", level: 2, did: "did:me:1", subAccount: "0xabc" });
    expect(meetsLevel(id, 2)).toBe(true);
    expect(meetsLevel(id, 3)).toBe(false);
    expect(describeMeId(id)).toBe("L2 Advanced");
  });

  it("an inactive ME ID never meets a level", async () => {
    const id = await readMeId(ADDR, TESTNET, { fetch: mockFetch(info({ status: "DID_STATUS_INACTIVE", kyc_level: 2 })) });
    expect(id.status).toBe("inactive");
    expect(meetsLevel(id, 1)).toBe(false);
    expect(describeMeId(id)).toMatch(/does not count/);
  });

  it("DID not found is 'none'; other errors throw", async () => {
    const nf = mockFetch({ "/metaearth/did/did": () => Response.json({ code: 2, message: "rpc error: DID not found" }, { status: 500 }) });
    const id = await readMeId(ADDR, TESTNET, { fetch: nf });
    expect(id.status).toBe("none");
    expect(describeMeId(id)).toBe("No ME ID");
    expect(isDidNotFound({ code: 111, codespace: "did" }, "")).toBe(true);
    const boom = mockFetch({ "/metaearth/did/did": () => new Response("gateway timeout", { status: 504 }) });
    await expect(readMeId(ADDR, TESTNET, { fetch: boom })).rejects.toMatchObject({ code: "HTTP" });
    await expect(readMeId(ADDR, TESTNET, { fetch: mockFetch({ "/metaearth/did/did": {} }) })).rejects.toMatchObject({ code: "BAD_RESPONSE" });
    expect((await readMeId(ADDR, TESTNET, { fetch: mockFetch(info({ did: "" })) })).status).toBe("none");
  });
});
