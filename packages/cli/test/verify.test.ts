import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Interface, id } from "ethers";
import { describe, expect, it } from "vitest";
import { ask, at, check, defaultFile, verify, type Claim, type Claims, type Snapshot } from "../src/commands/verify.ts";
import { run } from "../src/main.ts";
import { ctx, tempDir } from "./helpers.ts";
import { TESTNET } from "@shipyard-me/sdk";

const claims = JSON.parse(readFileSync(defaultFile("claims.json"), "utf8")) as Claims;
const snapshot = JSON.parse(readFileSync(defaultFile("verify-snapshot.json"), "utf8")) as Snapshot;

/** A fake ME testnet: answers eth_call, eth_getCode and REST from the tables given. */
function chain(opts: { calls?: Record<string, { result?: string; revert?: string }>; code?: string; rest?: Record<string, unknown> }) {
  return (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === TESTNET.evmRpc) {
      const body = JSON.parse(String(init?.body)) as { method: string; params: [{ data: string }] };
      if (body.method === "eth_getCode") return Response.json({ jsonrpc: "2.0", id: 1, result: opts.code ?? "0x" });
      const c = opts.calls?.[body.params[0].data.slice(0, 10)];
      if (c?.revert) return Response.json({ jsonrpc: "2.0", id: 1, error: { code: 3, message: "execution reverted", data: c.revert } });
      return Response.json({ jsonrpc: "2.0", id: 1, result: c?.result ?? "0x" });
    }
    const path = new URL(url).pathname;
    const hit = Object.entries(opts.rest ?? {}).find(([p]) => path.startsWith(p));
    return hit ? Response.json(hit[1]) : new Response(JSON.stringify({ code: 5, message: "not found" }), { status: 404 });
  }) as typeof fetch;
}

describe("shipyard verify: the claims file", () => {
  it("has unique ids, a known kind each, and a snapshot answer for every claim", () => {
    const ids = claims.claims.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of claims.claims) {
      expect(["evm_code", "evm_call", "cw_contract", "cw_query", "tx", "meid"]).toContain(c.kind);
      expect(snapshot.answers, c.id).toHaveProperty(c.id);
    }
    expect(claims.network).toBe("testnet");
  });

  it("every saved answer still satisfies its claim", () => {
    for (const c of claims.claims) {
      const problems = c.kind === "evm_code" && !c.expect ? (Number(at(snapshot.answers[c.id], "bytes")) > 0 ? [] : ["no code"]) : check(snapshot.answers[c.id], c.expect);
      expect(problems, c.id).toEqual([]);
    }
  });
});

describe("shipyard verify: matching", () => {
  it("reads nested paths and checks eq, gte, includes and reverts", () => {
    const answer = { member: { deposit_id: 23 }, values: ["1,0,0"], revert: id("AlreadyVoted(address)").slice(0, 10) };
    expect(at(answer, "member.deposit_id")).toBe(23);
    expect(check(answer, [{ path: "member.deposit_id", eq: "23" }, { path: "member.deposit_id", gte: 1 }, { path: "values.0", includes: "1" }])).toEqual([]);
    expect(check(answer, [{ path: "revert", error: "AlreadyVoted(address)" }])).toEqual([]);
    expect(check(answer, [{ path: "member.deposit_id", eq: "24" }])[0]).toContain("expected 24");
    expect(check(answer, [{ path: "revert", error: "NotVerified(address,uint8,uint8)" }])[0]).toContain("expected revert");
    expect(check({}, [{ path: "missing", eq: "x" }])[0]).toContain("(missing)");
  });
});

describe("shipyard verify: asking the chain", () => {
  it("decodes a view call, reports a revert's selector, and measures code", async () => {
    const threshold = new Interface(["function threshold() view returns (uint256)"]);
    const sel = threshold.getFunction("threshold")!.selector;
    const vote = new Interface(["function vote(uint256)"]).getFunction("vote")!.selector;
    const already = id("AlreadyVoted(address)").slice(0, 10);
    const f = chain({ calls: { [sel]: { result: threshold.encodeFunctionResult("threshold", [2]) }, [vote]: { revert: already + "00".repeat(32) } }, code: "0x6080" });

    const call: Claim = { id: "t", group: "g", what: "w", kind: "evm_call", to: "0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F", call: "threshold()(uint256)" };
    expect(await ask(call, TESTNET, f)).toEqual({ values: ["2"] });
    const rev: Claim = { id: "v", group: "g", what: "w", kind: "evm_call", to: "0xc128B226B6e872c49019C954513449F703171D4c", call: "vote(uint256)()", args: [1] };
    expect(await ask(rev, TESTNET, f)).toEqual({ revert: already });
    expect(await ask({ id: "c", group: "g", what: "w", kind: "evm_code", address: "0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F" }, TESTNET, f)).toEqual({ bytes: 2 });
  });

  it("reads a CosmWasm smart query and contract info over REST", async () => {
    const f = chain({ rest: { "/cosmwasm/wasm/v1/contract/me1abc/smart/": { data: { ok: true } }, "/cosmwasm/wasm/v1/contract/me1abc": { contract_info: { code_id: "83" } } } });
    expect(await ask({ id: "q", group: "g", what: "w", kind: "cw_query", contract: "me1abc", msg: { config: {} } }, TESTNET, f)).toEqual({ ok: true });
    expect(await ask({ id: "i", group: "g", what: "w", kind: "cw_contract", address: "me1abc" }, TESTNET, f)).toEqual({ code_id: "83" });
  });
});

describe("shipyard verify: the command", () => {
  it("passes offline against the shipped snapshot, with no network", async () => {
    const offline = ctx({ fetch: (() => Promise.reject(new Error("no network in offline mode"))) as typeof fetch });
    const out = await verify(offline, { offline: true });
    expect(out.ok).toBe(true);
    expect(out.text).toContain(`${claims.claims.length} of ${claims.claims.length} claims hold`);
    expect(out.text).toContain("(offline)");
  });

  it("fails, exits 1 and does not save when a live answer is wrong", async () => {
    const dir = tempDir();
    const file = join(dir, "claims.json");
    const snap = join(dir, "snap.json");
    const one: Claims = { network: "testnet", claims: [{ id: "reg", group: "Deployments", what: "registry", kind: "evm_code", address: "0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F" }] };
    writeFileSync(file, JSON.stringify(one));
    const r = await run(["verify", "--claims", file, "--snapshot", snap, "--json"], ctx({ fetch: chain({ code: "0x" }) }));
    expect(r.code).toBe(1);
    const j = JSON.parse(r.stdout);
    expect(j.results[0]).toMatchObject({ ok: false, detail: "no contract code at this address" });

    const saved = await run(["verify", "--claims", file, "--snapshot", snap, "--save"], ctx({ fetch: chain({ code: "0x6080" }) }));
    expect(saved.code).toBe(0);
    expect(JSON.parse(readFileSync(snap, "utf8")).answers.reg).toEqual({ bytes: 2 });
  });

  it("refuses claims for another network and --save with --offline", async () => {
    await expect(verify(ctx({ net: { ...TESTNET, name: "mainnet" } }))).rejects.toThrow(/run with --network testnet/);
    await expect(verify(ctx(), { offline: true, save: true })).rejects.toThrow(/--save needs a live run/);
  });
});
