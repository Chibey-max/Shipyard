import { describe, expect, it } from "vitest";
import type { JsonRpcProvider } from "ethers";
import { EvmClient, TESTNET } from "../src/index.ts";

describe("EvmClient.chainId", () => {
  it("asks the node instead of echoing the configured network", async () => {
    const node = (id: string) => ({ send: async (m: string) => (m === "eth_chainId" ? id : null) }) as unknown as JsonRpcProvider;
    expect(await new EvmClient(TESTNET, node("0x190")).chainId()).toBe(400);
    // a node on another chain must show up as that chain, not as 400
    expect(await new EvmClient(TESTNET, node("0x1")).chainId()).toBe(1);
  });
});
