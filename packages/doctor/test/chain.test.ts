import { describe, expect, it } from "vitest";
import { MAINNET } from "@shipyard-me/sdk";
import { CHAIN_TOOLS, ChainTools } from "../src/chain.ts";

const ME1 = "me1wzvhjux9rqfdcwspp37srdgwp5tac7wgc9jya3";
const HASH = "CD".repeat(32);

function hub(over: Record<string, unknown> = {}): typeof fetch {
  const routes: Record<string, unknown> = {
    "/cosmos/tx/v1beta1/txs/": { tx_response: { txhash: HASH, height: "77", code: 13, codespace: "sdk", raw_log: "insufficient fees", gas_used: "1", gas_wanted: "2" } },
    "/cosmos/base/tendermint/v1beta1/node_info": { default_node_info: { network: "mechain_400-1", moniker: "beta" }, application_version: { version: "v1.2.0", git_commit: "abc123", cosmos_sdk_version: "v0.47.5" } },
    "/cosmos/base/tendermint/v1beta1/blocks/latest": { block: { header: { height: "123456" } } },
    "/cosmos/staking/v1beta1/params": { params: { bond_denom: "umec" } },
    "/cosmos/bank/v1beta1/params": { params: { default_send_enabled: true } },
    "/cosmwasm/wasm/v1/codes/params": { params: { code_upload_access: { permission: "Everybody" } } },
    "/metaearth/did/did": { info: { did: "did:me:x", status: "DID_STATUS_ACTIVE", kycLevel: "KYC_LEVEL_ONE" } },
    "/cosmos/bank/v1beta1/balances/": { balances: [{ denom: "umec", amount: "100000000" }] },
    ...over,
  };
  return (async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    if (init?.method === "POST") return Response.json({ jsonrpc: "2.0", id: 1, result: "0x190" });
    const key = Object.keys(routes).find((p) => routes[p] !== undefined && (url.pathname + url.search).startsWith(p));
    if (!key) return Response.json({ code: 5, message: "Not Found" }, { status: 404 });
    const v = routes[key];
    return typeof v === "function" ? (v as () => Response)() : Response.json(v);
  }) as typeof fetch;
}

describe("Doctor chain tools (DOC-03)", () => {
  it("define a JSON schema for each tool", () => {
    expect(CHAIN_TOOLS.map((t) => t.name)).toEqual(["tx_lookup", "chain_params", "me_id_lookup", "node_info", "balance", "evm_chain_id"]);
    for (const t of CHAIN_TOOLS) expect(t.parameters).toMatchObject({ type: "object", additionalProperties: false });
  });

  it("tx_lookup: code, codespace, log and explorer link", async () => {
    const r = await new ChainTools({ fetch: hub() }).run("tx_lookup", { hash: HASH });
    expect(r).toMatchObject({ height: 77, ok: false, code: 13, codespace: "sdk", rawLog: "insufficient fees", explorer: `https://www.explorer-testnet.me/en_US/transactions/${HASH}?netType=hub` });
  });

  it("chain_params: chain ID and module params; missing modules are left out", async () => {
    const r = await new ChainTools({ fetch: hub({ "/cosmwasm/wasm/v1/codes/params": undefined }) }).chainParams();
    expect(r).toMatchObject({ chainId: "mechain_400-1", expectedChainId: "mechain_400-1", staking: { bond_denom: "umec" } });
  });

  it("me_id_lookup: status and level; not found is level none", async () => {
    expect(await new ChainTools({ fetch: hub() }).run("me_id_lookup", { address: ME1 })).toMatchObject({ status: "active", level: 1, verified: true });
    const missing = hub({ "/metaearth/did/did": () => Response.json({ code: 5, message: "rpc error: code = NotFound desc = DID not found" }, { status: 404 }) });
    expect(await new ChainTools({ fetch: missing }).meIdLookup(ME1)).toMatchObject({ status: "none", verified: false });
    await expect(new ChainTools({ fetch: hub() }).meIdLookup("nope")).rejects.toThrow("not an address");
  });

  it("node_info: version, commit, height and whether the chain matches", async () => {
    expect(await new ChainTools({ fetch: hub() }).run("node_info")).toEqual({
      network: "mechain_400-1",
      moniker: "beta",
      appVersion: "v1.2.0",
      appCommit: "abc123",
      cosmosSdkVersion: "v0.47.5",
      latestHeight: 123456,
      expectedChainId: "mechain_400-1",
      matches: true,
    });
  });

  it("balance and evm_chain_id", async () => {
    const t = new ChainTools({ fetch: hub() });
    expect(await t.run("balance", { address: ME1 })).toEqual({ address: ME1, umec: "100000000" });
    expect(await t.run("evm_chain_id")).toEqual({ evmChainId: 400, expected: 400, matches: true });
    await expect(new ChainTools({ net: MAINNET, fetch: hub() }).evmChainId()).rejects.toThrow("no EVM RPC");
    await expect(t.run("send_tokens")).rejects.toThrow("unknown chain tool");
  });
});
