import { describe, expect, it } from "vitest";
import { MAINNET, RestClient, RpcClient, ShipyardError, TESTNET, explorerEvmTx, explorerTx, network, toMe1 } from "../src/index.ts";
import { mockFetch } from "./mockfetch.ts";

const ADDR = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const HASH = "a".repeat(64);

describe("networks", () => {
  it("knows testnet and the real mainnet port", () => {
    expect(network()).toBe(TESTNET);
    expect(TESTNET).toMatchObject({ chainId: "mechain_400-1", evmChainId: 400 });
    expect(MAINNET.rest).toContain(":11317");
    expect(() => network("devnet")).toThrow(/unknown network/);
    expect(explorerTx(TESTNET, "0x" + HASH)).toBe(`https://www.explorer-testnet.me/en-US/transactions/${HASH.toUpperCase()}?netType=hub`);
  });
});

describe("RestClient", () => {
  it("reads balances in umec", async () => {
    const calls: string[] = [];
    const rest = new RestClient(TESTNET, {
      fetch: mockFetch({ "/cosmos/bank/v1beta1/balances/": { balances: [{ denom: "umec", amount: "250000000" }, { denom: "ibc/X", amount: "5" }] } }, calls),
    });
    const b = await rest.balance(ADDR);
    expect(b).toEqual({ address: toMe1(ADDR), umec: 250_000_000n, others: [{ denom: "ibc/X", amount: 5n }] });
    expect(calls[0]).toContain(toMe1(ADDR));
    const empty = new RestClient(TESTNET, { fetch: mockFetch({ "/cosmos/bank/v1beta1/balances/": {} }) });
    expect((await empty.balance(ADDR)).umec).toBe(0n);
  });

  it("reads a transaction", async () => {
    const rest = new RestClient(TESTNET, {
      fetch: mockFetch({
        "/cosmos/tx/v1beta1/txs/": {
          tx_response: {
            txhash: HASH.toUpperCase(),
            height: "77",
            code: 5,
            codespace: "sdk",
            raw_log: "insufficient funds",
            gas_used: "1",
            gas_wanted: "2",
            timestamp: "2026-12-07T00:00:00Z",
            tx: { body: { memo: "hi", messages: [{ "@type": "/cosmos.bank.v1beta1.MsgSend" }] } },
          },
        },
      }),
    });
    const t = await rest.tx("0x" + HASH);
    expect(t).toMatchObject({ height: 77, ok: false, code: 5, codespace: "sdk", rawLog: "insufficient funds", memo: "hi" });
    expect(t.messages[0]!.type).toBe("/cosmos.bank.v1beta1.MsgSend");
    await expect(rest.tx("nope")).rejects.toMatchObject({ code: "INPUT" });
  });

  it("maps 404 to NOT_FOUND and other failures to HTTP", async () => {
    const rest = new RestClient(TESTNET, { fetch: mockFetch({ "/cosmos/tx/v1beta1/txs/": () => new Response("boom", { status: 500 }) }) });
    await expect(rest.tx(HASH)).rejects.toMatchObject({ code: "HTTP", status: 500 });
    await expect(rest.nodeInfo()).rejects.toMatchObject({ code: "NOT_FOUND" });
    const down = new RestClient(TESTNET, { fetch: (async () => { throw new TypeError("fetch failed"); }) as typeof fetch });
    await expect(down.balance(ADDR)).rejects.toBeInstanceOf(ShipyardError);
    await expect(down.balance(ADDR)).rejects.toMatchObject({ code: "UNREACHABLE" });
  });

  it("reads node info, height, params and fixed deposits", async () => {
    const rest = new RestClient(TESTNET, {
      fetch: mockFetch({
        "/cosmos/base/tendermint/v1beta1/node_info": {
          default_node_info: { network: "mechain_400-1", moniker: "m" },
          application_version: { version: "v2.0.0", git_commit: "abc", cosmos_sdk_version: "v0.47.5" },
        },
        "/cosmos/base/tendermint/v1beta1/blocks/latest": { block: { header: { height: "12345" } } },
        "/cosmos/staking/v1beta1/params": { params: { bond_denom: "umec" } },
        "/cosmos/bank/v1beta1/params": { params: { default_send_enabled: true } },
        "/metaearth/wstaking/fixed_deposit_by_acct/": {
          FixedDeposit: [{ id: "7", account: "me1x", principal: { denom: "umec", amount: "500000000" }, start_time: "s", end_time: "e", term: "180" }],
        },
      }),
    });
    expect(await rest.nodeInfo()).toEqual({ network: "mechain_400-1", moniker: "m", appVersion: "v2.0.0", appCommit: "abc", cosmosSdkVersion: "v0.47.5" });
    expect(await rest.latestHeight()).toBe(12345);
    expect(await rest.chainParams()).toEqual({ staking: { bond_denom: "umec" }, bank: { default_send_enabled: true } });
    const d = await rest.fixedDeposits(ADDR);
    expect(d[0]).toMatchObject({ id: "7", principal: { amount: 500_000_000n }, term: "180" });
  });

  it("chain_query only reads allow-listed paths", async () => {
    const rest = new RestClient(TESTNET, { fetch: mockFetch({ "/cosmos/staking/v1beta1/params": { params: {} } }) });
    expect(await rest.query("/cosmos/staking/v1beta1/params")).toEqual({ params: {} });
    for (const bad of ["/cosmos/tx/v1beta1/simulate", "cosmos/bank/v1beta1/", "/metaearth/../../etc", "https://evil"]) {
      await expect(rest.query(bad)).rejects.toMatchObject({ code: "INPUT" });
    }
  });

  it("reads contract info and smart queries", async () => {
    const calls: string[] = [];
    const rest = new RestClient(TESTNET, {
      fetch: mockFetch({ "/cosmwasm/wasm/v1/contract/": (u: URL) => Response.json(u.pathname.includes("/smart/") ? { data: { count: 1 } } : { contract_info: { code_id: "3" } }) }, calls),
    });
    expect(await rest.contractInfo(ADDR)).toEqual({ contract_info: { code_id: "3" } });
    expect(await rest.smartQuery(ADDR, { config: {} })).toEqual({ count: 1 });
    expect(calls[1]).toContain(encodeURIComponent(Buffer.from('{"config":{}}').toString("base64")));
  });
});

describe("RpcClient", () => {
  it("reads status and block time", async () => {
    const rpc = new RpcClient(TESTNET, {
      fetch: mockFetch({
        "/status": { result: { node_info: { network: "mechain_400-1", version: "0.37.2" }, sync_info: { latest_block_height: "99", latest_block_time: "t", catching_up: false } } },
        "/block": { result: { block: { header: { time: "2026-12-07T00:00:00Z" } } } },
      }),
    });
    expect(await rpc.status()).toEqual({ network: "mechain_400-1", version: "0.37.2", latestHeight: 99, latestTime: "t", catchingUp: false });
    expect(await rpc.blockTime(5)).toBe("2026-12-07T00:00:00Z");
  });

  it("surfaces RPC errors", async () => {
    const rpc = new RpcClient(TESTNET, { fetch: mockFetch({ "/status": { error: { message: "Internal", data: "height too high" } } }) });
    await expect(rpc.status()).rejects.toThrow(/height too high/);
  });
});

describe("EVM transactions on the explorer", () => {
  const EVM = "0x58722905d03be125c7ef17daf735661927a6b3cd65f254677ff9d45db4dbac28";
  const COSMOS = "E1F171F4FB25300B0D3B21F9A6F5538F125768A1ADBAC5BC6C9FDF04D728A94E";

  it("resolves an EVM hash to its Cosmos hash by the ethereum_tx event", async () => {
    const calls: string[] = [];
    const rest = new RestClient(TESTNET, { fetch: mockFetch({ "/cosmos/tx/v1beta1/txs?events=": { tx_responses: [{ txhash: COSMOS }] } }, calls) });
    expect(await rest.cosmosHashForEvmTx(EVM)).toBe(COSMOS);
    expect(decodeURIComponent(calls[0]!)).toContain(`ethereum_tx.ethereumTxHash='${EVM}'`);
    const empty = new RestClient(TESTNET, { fetch: mockFetch({ "/cosmos/tx/v1beta1/txs?events=": { tx_responses: [] } }) });
    expect(await empty.cosmosHashForEvmTx(EVM)).toBeNull();
    await expect(rest.cosmosHashForEvmTx("0x12")).rejects.toMatchObject({ code: "INPUT" });
  });

  it("reads a transaction by its EVM hash, and a reverted EVM transaction as failed", async () => {
    const reverted = { tx_response: { txhash: COSMOS, height: "7", code: 0, raw_log: "", gas_used: "21000", gas_wanted: "30000", events: [{ type: "ethereum_tx", attributes: [{ key: "ethereumTxHash", value: EVM }, { key: "ethereumTxFailed", value: "execution reverted" }] }] } };
    const calls: string[] = [];
    const rest = new RestClient(TESTNET, { fetch: mockFetch({ [`/cosmos/tx/v1beta1/txs/${COSMOS}`]: reverted, "/cosmos/tx/v1beta1/txs?events=": { tx_responses: [{ txhash: COSMOS }] } }, calls) });
    const t = await rest.tx(EVM);
    expect(t).toMatchObject({ hash: COSMOS, ok: false, code: 0, codespace: "evm", rawLog: "execution reverted" });
    expect(calls).toHaveLength(3);
    const fine = new RestClient(TESTNET, { fetch: mockFetch({ [`/cosmos/tx/v1beta1/txs/${COSMOS}`]: { tx_response: { ...reverted.tx_response, events: [{ type: "ethereum_tx", attributes: [{ key: "ethereumTxHash", value: EVM }] }] } } }) });
    expect(await fine.tx(COSMOS)).toMatchObject({ ok: true, codespace: "" });
    const none = new RestClient(TESTNET, { fetch: mockFetch({ "/cosmos/tx/v1beta1/txs?events=": { tx_responses: [] } }) });
    await expect(none.tx(EVM)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("links the Cosmos hash, or the address page when it is not indexed yet", () => {
    expect(explorerEvmTx(TESTNET, COSMOS, "me1x")).toBe(`https://www.explorer-testnet.me/en-US/transactions/${COSMOS}?netType=hub`);
    expect(explorerEvmTx(TESTNET, null, "me1x")).toBe("https://www.explorer-testnet.me/en-US/accountDetails/me1x");
  });
});
