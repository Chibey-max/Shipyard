import { describe, expect, it } from "vitest";
import { run } from "../src/main.ts";
import { ctx, mockFetch } from "./helpers.ts";

const ADDR = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const ME1 = "me1wzvhjux9rqfdcwspp37srdgwp5tac7wgc9jya3";
const HASH = "AB".repeat(32);

describe("shipyard meid (CLI-03)", () => {
  it("shows level and status, and --json", async () => {
    const fetch = mockFetch({ "/metaearth/did/did": { info: { did: "did:me:x", status: "DID_STATUS_ACTIVE", kycLevel: "KYC_LEVEL_TWO", sub_account: "0xabc" } } });
    const human = await run(["meid", ADDR], ctx({ fetch }));
    expect(human.code).toBe(0);
    expect(human.stdout).toContain("L2 Advanced");
    expect(human.stdout).toContain(ME1);
    expect(human.stdout).not.toContain("did:me:x");
    const json = JSON.parse((await run(["meid", ME1, "--json"], ctx({ fetch }))).stdout);
    expect(json).toEqual({ network: "testnet", address: ME1, evm: ADDR, status: "active", level: 2, verified: true, subAccount: "0xabc", hasDid: true });
  });

  it("explains a missing ME ID", async () => {
    const fetch = mockFetch({ "/metaearth/did/did": () => Response.json({ code: 2, message: "DID not found" }, { status: 500 }) });
    const r = await run(["meid", ADDR], ctx({ fetch }));
    expect(r.stdout).toContain("No ME ID");
    expect(r.stdout).toContain("faucet");
  });

  it("rejects a bad address and unknown commands", async () => {
    const r = await run(["meid", "hello", "--json"], ctx());
    expect(r.code).toBe(1);
    expect(JSON.parse(r.stdout).error.code).toBe("INPUT");
    expect((await run(["fly"], ctx())).stdout).toContain("unknown command");
    expect((await run([], ctx())).stdout).toContain("npx create-me-dapp");
  });
});

describe("shipyard balance, tx, convert (CLI-03)", () => {
  it("balance in MEC at 8 decimals", async () => {
    const fetch = mockFetch({ "/cosmos/bank/v1beta1/balances/": { balances: [{ denom: "umec", amount: "123456789" }] } });
    const r = await run(["balance", ADDR], ctx({ fetch }));
    expect(r.stdout).toContain("1.23456789 MEC");
    const j = JSON.parse((await run(["balance", ADDR, "--json"], ctx({ fetch }))).stdout);
    expect(j).toMatchObject({ address: ME1, umec: "123456789", mec: "1.23456789" });
  });

  it("tx: success, and a failure exits 1 with a Doctor hint", async () => {
    const answer = (code: number) =>
      mockFetch({
        "/cosmos/tx/v1beta1/txs/": {
          tx_response: { txhash: HASH, height: "9", code, codespace: code ? "sdk" : "", raw_log: code ? "insufficient fees" : "", gas_used: "5", gas_wanted: "9", timestamp: "t", tx: { body: { messages: [{ "@type": "/cosmos.bank.v1beta1.MsgSend" }], memo: "m" } } },
        },
      });
    const ok = await run(["tx", HASH], ctx({ fetch: answer(0) }));
    expect(ok.code).toBe(0);
    expect(ok.stdout).toContain("Success");
    expect(ok.stdout).toContain("MsgSend");
    expect(ok.stdout).toContain(`https://www.explorer-testnet.me/en-US/transactions/${HASH}?netType=hub`);
    const bad = await run(["tx", HASH], ctx({ fetch: answer(13) }));
    expect(bad.code).toBe(1);
    expect(bad.stdout).toContain("Failed (code 13, sdk)");
    expect(bad.stdout).toContain('shipyard doctor "insufficient fees"');
    const j = JSON.parse((await run(["tx", HASH, "--json"], ctx({ fetch: answer(0) }))).stdout);
    expect(j).toMatchObject({ hash: HASH, ok: true, height: 9 });
    expect((await run(["tx"], ctx())).code).toBe(1);
  });

  it("convert both ways", async () => {
    expect(JSON.parse((await run(["convert", ADDR, "--json"], ctx())).stdout)).toEqual({ me1: ME1, evm: ADDR });
    expect((await run(["convert", ME1], ctx())).stdout).toContain(ADDR);
  });

  it("network errors become a clear message", async () => {
    const fetch = (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof globalThis.fetch;
    const r = await run(["balance", ADDR], ctx({ fetch }));
    expect(r.code).toBe(1);
    expect(r.stdout).toMatch(/unreachable/);
  });
});
