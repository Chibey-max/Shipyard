// Integration tests against live ME testnet. Run with `pnpm test:testnet` (SHIPYARD_TESTNET=1).
// Set SHIPYARD_TEST_ADDRESS to a testnet wallet that has an ME ID for the ME ID checks.
import { describe, expect, it } from "vitest";
import { EvmClient, RestClient, RpcClient, TESTNET, readMeId, toMe1 } from "../src/index.ts";

const live = process.env.SHIPYARD_TESTNET === "1";
const withId = process.env.SHIPYARD_TEST_ADDRESS;

describe.skipIf(!live)("ME testnet (live)", { timeout: 30_000 }, () => {
  it("REST node info is mechain_400-1", async () => {
    const info = await new RestClient(TESTNET).nodeInfo();
    expect(info.network).toBe("mechain_400-1");
  });

  it("RPC is up and producing blocks", async () => {
    const s = await new RpcClient(TESTNET).status();
    expect(s.network).toBe("mechain_400-1");
    expect(s.latestHeight).toBeGreaterThan(0);
  });

  it("EVM chain ID is 400", async () => {
    expect(await new EvmClient(TESTNET).chainId()).toBe(400);
  });

  it("a fresh address has no ME ID and zero balance", async () => {
    const empty = toMe1("0x000000000000000000000000000000000000dEaD");
    expect((await readMeId(empty)).status).toBe("none");
    expect((await new RestClient(TESTNET).balance(empty)).umec).toBe(0n);
  });

  it.skipIf(!withId)("reads a real ME ID", async () => {
    const id = await readMeId(withId!);
    expect(id.status).toBe("active");
    expect(id.level).toBeGreaterThanOrEqual(1);
  });
});
