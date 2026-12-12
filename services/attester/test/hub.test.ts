import { describe, expect, it, vi } from "vitest";
import { HubClient, HubError, isDidNotFound, parseLevel } from "../src/hub.ts";
import { FakeHub } from "./helpers.ts";

const ADDR = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

describe("HubClient.meId", () => {
  it("reads proto-JSON enum names", async () => {
    const hub = new FakeHub();
    hub.setMeId(ADDR, { did: "did:me:1", kycLevel: "KYC_LEVEL_TWO", sub_account: "0xabc" });
    const r = await new HubClient("https://hub.test", hub.fetch).meId(ADDR);
    expect(r).toMatchObject({ did: "did:me:1", active: true, level: 2, subAccount: "0xabc" });
    expect(hub.calls[0]).toMatch(/^\/metaearth\/did\/did\?address=me1/);
  });

  it("reads numbers and snake_case", async () => {
    const fetchImpl = (async () =>
      Response.json({ info: { did: "d", address: "me1x", status: 1, kyc_level: "1", subAccount: "" } })) as typeof fetch;
    const r = await new HubClient("https://hub.test/", fetchImpl).meId(ADDR);
    expect(r).toMatchObject({ active: true, level: 1 });
  });

  it("maps DID not found (did, 111) to null", async () => {
    const r = await new HubClient("https://hub.test", new FakeHub().fetch).meId(ADDR);
    expect(r).toBeNull();
    expect(isDidNotFound({ code: 111, codespace: "did" }, "")).toBe(true);
    expect(isDidNotFound(null, "codespace: did, code: 111")).toBe(true);
    expect(isDidNotFound({ code: 111, codespace: "wasm" }, "")).toBe(false);
  });

  it("treats every other failure as an error, never as no ME ID", async () => {
    const down = new FakeHub();
    down.down = true;
    await expect(new HubClient("https://hub.test", down.fetch).meId(ADDR)).rejects.toBeInstanceOf(HubError);
    const fail = (async () => new Response("upstream timeout", { status: 504 })) as typeof fetch;
    await expect(new HubClient("https://hub.test", fail).meId(ADDR)).rejects.toThrow(/504/);
    const noInfo = (async () => Response.json({})) as typeof fetch;
    await expect(new HubClient("https://hub.test", noInfo).meId(ADDR)).rejects.toThrow(/no info/);
  });

  it("parses levels", () => {
    expect(parseLevel("KYC_LEVEL_FIVE")).toBe(5);
    expect(parseLevel(3)).toBe(3);
    expect(parseLevel("bogus")).toBe(0);
  });
});

describe("HubClient default fetch", () => {
  it("calls the global fetch unbound, as Cloudflare Workers requires", async () => {
    // Workers throws "Illegal invocation" when fetch runs with another object as `this`.
    const strict = vi.fn(function (this: unknown, _url: string, _init?: RequestInit) {
      if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation");
      return Promise.resolve(Response.json({ info: { did: "d", address: "me1x", status: 1, kyc_level: "1" } }));
    });
    vi.stubGlobal("fetch", strict);
    try {
      const r = await new HubClient("https://hub.test").meId(ADDR);
      expect(r).toMatchObject({ active: true, level: 1 });
      expect(strict).toHaveBeenCalledOnce();
      const init = (strict.mock.calls[0] as unknown[])[1] as RequestInit;
      expect((init.headers as Record<string, string>)["user-agent"]).toMatch(/^shipyard-attester\//);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("HubClient.findTransfer", () => {
  const to = "0x000000000000000000000000000000000000bEEF";
  const q = { from: ADDR, to, amountUmec: 12_345n, memo: "SY-ABC", after: 1000, before: 1600 };

  it("finds an exact match inside the window", async () => {
    const hub = new FakeHub();
    hub.addTransfer(ADDR, to, 12_345n, "SY-ABC", 1200);
    const r = await new HubClient("https://hub.test", hub.fetch).findTransfer(q);
    expect(r?.height).toBe(123);
    expect(hub.calls[0]).toContain("events=");
    // ME testnet returns nothing for transfer.recipient + message.sender
    expect(decodeURIComponent(hub.calls[0]!)).toContain("transfer.sender=");
    expect(decodeURIComponent(hub.calls[0]!)).not.toContain("message.sender=");
  });

  it("ignores wrong memo, amount, time window and failed txs", async () => {
    const hub = new FakeHub();
    hub.addTransfer(ADDR, to, 12_345n, "SY-XYZ", 1200);
    hub.addTransfer(ADDR, to, 12_346n, "SY-ABC", 1200);
    hub.addTransfer(ADDR, to, 12_345n, "SY-ABC", 999);
    hub.addTransfer(ADDR, to, 12_345n, "SY-ABC", 1601);
    hub.addTransfer(ADDR, to, 12_345n, "SY-ABC", 1200, 5);
    expect(await new HubClient("https://hub.test", hub.fetch).findTransfer(q)).toBeNull();
  });

  it("falls back to query= for newer Cosmos SDK nodes", async () => {
    const calls: string[] = [];
    const fetchImpl = (async (u: string) => {
      calls.push(String(u));
      return String(u).includes("events=") ? new Response("bad", { status: 400 }) : Response.json({ tx_responses: [] });
    }) as unknown as typeof fetch;
    expect(await new HubClient("https://hub.test", fetchImpl).findTransfer(q)).toBeNull();
    expect(calls[1]).toContain("query=");
  });

  it("errors when the search fails", async () => {
    const fetchImpl = (async () => new Response("bad", { status: 500 })) as typeof fetch;
    await expect(new HubClient("https://hub.test", fetchImpl).findTransfer(q)).rejects.toThrow(/search failed/);
  });
});
