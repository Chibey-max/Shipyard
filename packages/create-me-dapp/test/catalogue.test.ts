import { describe, expect, it } from "vitest";
import { TEMPLATES as MCP_TEMPLATES } from "../../mcp/src/templates.ts";
import { TESTNET as SDK_TESTNET } from "../../sdk/src/networks.ts";
import { TEMPLATES, TESTNET } from "../src/catalogue.ts";

describe("catalogue", () => {
  it("offers the same templates and languages as shipyard-mcp's scaffold_project", () => {
    expect(TEMPLATES.map((t) => [t.id, t.languages])).toEqual(MCP_TEMPLATES.map((t) => [t.id, t.languages]));
    for (const t of TEMPLATES) {
      const m = MCP_TEMPLATES.find((x) => x.id === t.id)!;
      expect(t.requirement).toBe(m.requirement);
      if (t.rust) expect(t.rust.instantiate).toBe(m.instantiate.rust);
    }
  });

  it("has a source and README notes for every language a template offers", () => {
    for (const t of TEMPLATES) {
      for (const l of t.languages) {
        expect(t[l], `${t.id} ${l}`).toBeDefined();
        expect(t.howItWorks[l]?.length, `${t.id} ${l}`).toBeGreaterThan(0);
      }
    }
  });

  it("uses the SDK's testnet endpoints", () => {
    expect(TESTNET.chainId).toBe(SDK_TESTNET.chainId);
    expect(TESTNET.evmChainId).toBe(SDK_TESTNET.evmChainId);
    expect(TESTNET.rpc).toBe(SDK_TESTNET.rpc);
    expect(TESTNET.rest).toBe(SDK_TESTNET.rest);
    expect(TESTNET.evmRpc).toBe(SDK_TESTNET.evmRpc);
    expect(TESTNET.explorer).toBe(SDK_TESTNET.explorer);
    expect(TESTNET.faucet).toBe(SDK_TESTNET.faucet);
  });

  it("has no em dashes in user-facing text", () => {
    const text = JSON.stringify(TEMPLATES);
    expect(text).not.toContain("\u2014");
  });
});
