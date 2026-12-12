// DOC-03 "done when": each chain tool returns live testnet data. Run: pnpm test:testnet (SHIPYARD_TESTNET=1).
// SHIPYARD_TEST_ADDRESS: a testnet wallet with an ME ID. SHIPYARD_TEST_TX: any testnet tx hash.
import { describe, expect, it } from "vitest";
import { ChainTools } from "../src/chain.ts";

const live = process.env.SHIPYARD_TESTNET === "1";
const withId = process.env.SHIPYARD_TEST_ADDRESS;
const txHash = process.env.SHIPYARD_TEST_TX;

describe.skipIf(!live)("Doctor chain tools on ME testnet (live)", { timeout: 30_000 }, () => {
  const t = new ChainTools();

  it("node_info is mechain_400-1 and producing blocks", async () => {
    const n = await t.nodeInfo();
    expect(n.matches).toBe(true);
    expect(n.latestHeight).toBeGreaterThan(0);
    expect(n.appVersion).not.toBe("");
  });

  it("chain_params reports the chain and the bond denom", async () => {
    const p = (await t.chainParams()) as { chainId: string; staking?: { bond_denom?: string } };
    expect(p.chainId).toBe("mechain_400-1");
    expect(p.staking?.bond_denom).toBe("umec");
  });

  it("evm_chain_id is 400", async () => {
    expect(await t.evmChainId()).toMatchObject({ evmChainId: 400, matches: true });
  });

  it.skipIf(!withId)("me_id_lookup reads a real ME ID", async () => {
    expect(await t.meIdLookup(withId!)).toMatchObject({ status: "active", verified: true });
  });

  it.skipIf(!txHash)("tx_lookup reads a real transaction", async () => {
    expect((await t.txLookup(txHash!)).height).toBeGreaterThan(0);
  });
});
