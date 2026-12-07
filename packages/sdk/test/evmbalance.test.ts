import { describe, expect, it } from "vitest";
import type { JsonRpcProvider } from "ethers";
import { EvmClient, TESTNET, WEI_PER_UMEC } from "../src/index.ts";

describe("EvmClient.balanceUmec", () => {
  it("converts the EVM's 18 decimals to umec", async () => {
    // Real testnet pair: bank 393460151 umec, eth_getBalance 3934601510000000000
    const node = { getBalance: async () => 3_934_601_510_000_000_000n } as unknown as JsonRpcProvider;
    expect(await new EvmClient(TESTNET, node).balanceUmec("0x0e679103a42a4254fd4453B2f50bBe2c9822FBE4")).toBe(393_460_151n);
    expect(WEI_PER_UMEC).toBe(10n ** 10n);
  });
});
