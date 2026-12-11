import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TESTNET } from "@shipyard-me/sdk";
import { FEE_COLLECTOR, summarize, txHash } from "../src/block.ts";
import { telegramSink, webhookSink } from "../src/deliver.ts";
import { Follower } from "../src/follow.ts";
import { match } from "../src/match.ts";
import { MAX_PER_CHAT, WatchStore } from "../src/store.ts";
import { parseWatch, type Watch } from "../src/watch.ts";
import { tick } from "../src/worker.ts";

const ev = (type: string, attrs: Record<string, string>) => ({ type, attributes: Object.entries(attrs).map(([key, value]) => ({ key, value })) });
const DEPLOYER = "me1g0junzcee8c2th7273g4g2ppq0pw4u9raxaj6c";
const ALICE = "me1wzvhjux9rqfdcwspp37srdgwp5tac7wgc9jya3";
const TX = Buffer.from("a transaction").toString("base64");

// Event shapes copied from ME testnet block 5788440 (the poll deploy) and the did module's events.go
const evmDeploy = {
  code: 0,
  events: [
    ev("transfer", { recipient: FEE_COLLECTOR, sender: DEPLOYER, amount: "1umec" }),
    ev("message", { sender: DEPLOYER }),
    ev("ethereum_tx", { ethereumTxHash: "0x6db2", txIndex: "0" }),
    ev("message", { action: "/ethermint.evm.v1.MsgEthereumTx", sender: DEPLOYER }),
    ev("ethereum_tx", { amount: "0", ethereumTxHash: "0x6db2", txIndex: "0", txGasUsed: "1116975", txHash: "766E" }),
    ev("message", { module: "evm", sender: "0x43e5c98b19C9f0A5dFcAF45154282103C2eaF0a3", txType: "2" }),
  ],
};
const evmCall = (to: string, amountWei = "0") => ({
  code: 0,
  events: [ev("message", { sender: DEPLOYER }), ev("ethereum_tx", { amount: amountWei, ethereumTxHash: "0x1", txGasUsed: "1", recipient: to }), ev("message", { module: "evm", sender: "0x43e5c98b19C9f0A5dFcAF45154282103C2eaF0a3" })],
});
const bankSend = (umec: string, code = 0) => ({ code, events: [ev("message", { sender: DEPLOYER }), ev("transfer", { recipient: FEE_COLLECTOR, sender: DEPLOYER, amount: "10000umec" }), ev("transfer", { recipient: ALICE, sender: DEPLOYER, amount: `${umec}umec` })] });
const wasmInstantiate = { code: 0, events: [ev("message", { sender: ALICE }), ev("instantiate", { _contract_address: "me13c0qymncwge9y7d6jz8eyp5fj9cxm83yezycavf5k4g5t2pywwksmy3p9n", code_id: "84" })] };
const newDid = { code: 0, events: [ev("create_did", { did: "did:me:1", address: ALICE, status: "DID_STATUS_ACTIVE" })] };

describe("/watch parsing (SIG-03)", () => {
  it("reads every watch the bot offers", () => {
    expect(parseWatch("meid")).toEqual({ watch: { kind: "meid" } });
    expect(parseWatch(" deploys ")).toEqual({ watch: { kind: "deploys" } });
    expect(parseWatch("transfers 2.5")).toEqual({ watch: { kind: "transfers", minUmec: 250_000_000n } });
    expect(parseWatch("0x43e5c98b19C9f0A5dFcAF45154282103C2eaF0a3")).toEqual({ watch: { kind: "address", address: DEPLOYER, shown: "0x43e5c98b19C9f0A5dFcAF45154282103C2eaF0a3" } });
  });

  it("explains what is wrong", () => {
    for (const bad of ["", "transfers", "transfers lots", "transfers 0", "transfers 0.000000001", "meid 5", "pizza", "me1 me2 me3"]) expect(parseWatch(bad)).toHaveProperty("error");
  });
});

describe("block summaries", () => {
  it("finds an EVM deploy, its creator and Cosmos hash, and ignores the fee transfer", () => {
    const [t] = summarize(5788440, [TX], [evmDeploy]);
    expect(t).toMatchObject({ height: 5788440, hash: txHash(TX), ok: true, transfers: [], deploys: [{ vm: "evm", creator: DEPLOYER, ethHash: "0x6db2" }] });
    expect(t!.accounts).toEqual([DEPLOYER]);
  });

  it("finds bank transfers, EVM calls and value, CosmWasm instantiations and new ME IDs", () => {
    const [send, call, value, wasm, did] = summarize(1, [TX, TX, TX, TX, TX], [bankSend("500000000"), evmCall("0xb73CfB0ffD6d261Aad86518088E8a7cf626793e7"), evmCall("0x70997970C51812dc3A010C7d01b50e0d17dc79C8", "1500000000000000000"), wasmInstantiate, newDid]);
    expect(send!.transfers).toEqual([{ from: DEPLOYER, to: ALICE, umec: 500_000_000n }]);
    expect(call!.evmTo).toBe("0xb73CfB0ffD6d261Aad86518088E8a7cf626793e7");
    expect(value!.transfers).toEqual([{ from: DEPLOYER, to: ALICE, umec: 150_000_000n }]);
    expect(wasm!.deploys).toEqual([{ vm: "wasm", contract: "me13c0qymncwge9y7d6jz8eyp5fj9cxm83yezycavf5k4g5t2pywwksmy3p9n", codeId: "84", creator: undefined }]);
    expect(did!.meids).toEqual([{ change: "created", address: ALICE, status: "DID_STATUS_ACTIVE" }]);
  });

  it("decodes base64 events from older CometBFT nodes", () => {
    const b64 = (s: string) => Buffer.from(s).toString("base64");
    const old = { code: 0, events: [{ type: "transfer", attributes: [{ key: b64("recipient"), value: b64(ALICE) }, { key: b64("sender"), value: b64(DEPLOYER) }, { key: b64("amount"), value: b64("7umec") }] }] };
    expect(summarize(1, [TX], [old])[0]!.transfers).toEqual([{ from: DEPLOYER, to: ALICE, umec: 7n }]);
  });
});

describe("matching and alert text", () => {
  const txs = summarize(9, [TX, TX, TX, TX, TX], [bankSend("500000000"), bankSend("100"), evmDeploy, newDid, bankSend("900000000", 5)]);
  const sub = (watch: Watch) => [{ chatId: "c1", watch }];

  it("alerts transfers at or above the minimum, and only successful ones", () => {
    const a = match(sub({ kind: "transfers", minUmec: 100_000_000n }), txs, TESTNET);
    expect(a).toHaveLength(1);
    expect(a[0]!.text).toContain("5 MEC from me1g0junzc...aj6c to me1wzvhjux...jya3");
    expect(a[0]!.text).toContain(`https://www.explorer-testnet.me/en-US/transactions/${txHash(TX)}?netType=hub`);
  });

  it("alerts deploys, ME IDs and an address, including its failed transactions", () => {
    expect(match(sub({ kind: "deploys" }), txs, TESTNET).map((a) => a.text.split("\n")[1])).toEqual(["New EVM contract by 0x43e5c98b...F0a3"]);
    expect(match(sub({ kind: "meid" }), txs, TESTNET).map((a) => a.text.split("\n")[1])).toEqual(["New ME ID for me1wzvhjux...jya3"]);
    const mine = match(sub({ kind: "address", address: ALICE }), txs, TESTNET);
    expect(mine).toHaveLength(3);
    expect(mine[2]!.text).toContain("in a FAILED transaction");
    expect(mine[0]!.text).toContain("received 5 MEC from me1g0junzc...aj6c");
  });
});

describe("watch store", () => {
  it("adds, lists, removes and survives a restart", () => {
    const file = join(mkdtempSync(join(tmpdir(), "signals-")), "watches.json");
    const s = new WatchStore(file);
    expect(s.add("c1", { kind: "transfers", minUmec: 5n })).toBe("added");
    expect(s.add("c1", { kind: "transfers", minUmec: 5n })).toBe("exists");
    expect(s.add("c1", { kind: "meid" })).toBe("added");
    expect(new WatchStore(file).list("c1")).toEqual([{ kind: "transfers", minUmec: 5n }, { kind: "meid" }]);
    expect(s.remove("c1", { kind: "meid" })).toBe(1);
    expect(s.remove("c1", "all")).toBe(1);
    expect(new WatchStore(file).all()).toEqual([]);
  });

  it(`caps each chat at ${MAX_PER_CHAT} watches`, () => {
    const s = new WatchStore();
    for (let i = 1; i <= MAX_PER_CHAT; i++) expect(s.add("c", { kind: "transfers", minUmec: BigInt(i) })).toBe("added");
    expect(s.add("c", { kind: "meid" })).toBe("full");
    expect(s.add("other", { kind: "meid" })).toBe("added");
  });
});

describe("follower and worker", () => {
  function chain(tipRef: { tip: number }, blocks: Record<number, { time: string; results: unknown[] }>): typeof fetch {
    return (async (input: string | URL, init?: RequestInit) => {
      const u = String(input);
      if (init?.method === "POST") return Response.json({ result: { contractAddress: "0xdb0b0c8ff79c650ea35e2187954e2d82821ff206" } });
      if (u.endsWith("/status")) return Response.json({ result: { sync_info: { latest_block_height: String(tipRef.tip) } } });
      const h = Number(/height=(\d+)/.exec(u)![1]);
      const b = blocks[h] ?? { time: "2026-12-11T12:00:00Z", results: [] };
      if (u.includes("/block_results")) return Response.json({ result: { txs_results: b.results } });
      return Response.json({ result: { block: { header: { time: b.time }, data: { txs: b.results.map(() => TX) } } } });
    }) as typeof fetch;
  }

  it("starts at the tip, then delivers each new block's alerts in order", async () => {
    const ref = { tip: 100 };
    const f = new Follower({ fetch: chain(ref, { 100: { time: "x", results: [bankSend("900000000")] }, 101: { time: "2026-12-11T12:00:00Z", results: [evmDeploy] }, 102: { time: "2026-12-11T12:00:05Z", results: [bankSend("900000000")] } }) });
    const store = new WatchStore();
    store.add("c1", { kind: "deploys" });
    store.add("c1", { kind: "transfers", minUmec: 1n });
    const got: string[] = [];
    const deliver = async (a: { text: string; height: number }) => void got.push(`${a.height} ${a.text.split("\n")[1]}`);
    expect(await tick(f, store, deliver, TESTNET)).toMatchObject({ blocks: 1, alerts: 1 });
    ref.tip = 102;
    const r = await tick(f, store, deliver, TESTNET, () => Date.parse("2026-12-11T12:00:13Z"));
    expect(r).toEqual({ blocks: 2, alerts: 2, lagSeconds: 8 });
    expect(got).toEqual(["100 9 MEC from me1g0junzc...aj6c to me1wzvhjux...jya3", "101 New EVM contract 0xdb0b0c8ff79c650ea35e2187954e2d82821ff206 by 0x43e5c98b...F0a3", "102 9 MEC from me1g0junzc...aj6c to me1wzvhjux...jya3"]);
  });

  it("skips ahead after falling far behind, so alerts stay timely", async () => {
    const ref = { tip: 10 };
    const f = new Follower({ fetch: chain(ref, {}), maxLag: 6 });
    await f.next();
    ref.tip = 1_000;
    expect(await f.next()).toHaveLength(1);
    expect(f.height).toBe(1_000);
  });
});

describe("delivery", () => {
  const alert = (chatId: string) => ({ chatId, watch: "meid", height: 1, txHash: "AB", text: "hello" });

  it("posts alerts to the bot's webhook with its secret", async () => {
    let seen: RequestInit | undefined;
    const f = (async (_u: string, init: RequestInit) => ((seen = init), new Response("ok"))) as unknown as typeof fetch;
    await webhookSink("https://bot.example/alerts", "s3cret", f)(alert("c1"));
    expect(seen!.headers).toMatchObject({ authorization: "Bearer s3cret" });
    expect(JSON.parse(String(seen!.body))).toMatchObject({ chatId: "c1", text: "hello" });
  });

  it("paces Telegram: 3 seconds between two messages to one chat, and retries after a 429", async () => {
    let clock = 0;
    const waits: number[] = [];
    const sleep = async (ms: number) => void (waits.push(ms), (clock += ms));
    const sent: string[] = [];
    let first = true;
    const f = (async (_u: string, init: RequestInit) => {
      const b = JSON.parse(String(init.body)) as { chat_id: string };
      if (first) {
        first = false;
        return Response.json({ ok: false, parameters: { retry_after: 2 } }, { status: 429 });
      }
      sent.push(b.chat_id);
      return Response.json({ ok: true });
    }) as unknown as typeof fetch;
    const send = telegramSink("T", f, sleep, () => clock);
    await Promise.all([send(alert("g1")), send(alert("g1")), send(alert("g2"))]);
    await send(alert("g2"));
    expect(sent).toEqual(["g1", "g1", "g2", "g2"]);
    expect(waits).toContain(2_000);
    expect(waits.some((w) => w >= 2_900)).toBe(true);
  });
});
