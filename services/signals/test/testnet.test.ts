// Live check against ME testnet: SHIPYARD_TESTNET=1 pnpm --filter @shipyard-me/signals test:testnet
import { describe, expect, it } from "vitest";
import { Follower } from "../src/follow.ts";

describe.skipIf(!process.env.SHIPYARD_TESTNET)("Signals on ME testnet", () => {
  it("finds the poll deploy of Dec 11 in block 5788440", async () => {
    const f = new Follower();
    const b = await f.block(5788440);
    await f.enrich(b.txs);
    const t = b.txs.find((x) => x.hash === "766EFD5FA28BDF048B8147471A58F80A3561FB30157BC3BCCF0783B667A4F49B");
    expect(t?.deploys).toEqual([{ vm: "evm", creator: "me1g0junzcee8c2th7273g4g2ppq0pw4u9raxaj6c", ethHash: "0x6db239fda305cfa1dc8a993d17c201953fc23a338ed324745a89c56ae5336406", contract: "0xdb0b0c8ff79c650ea35e2187954e2d82821ff206" }]);
  }, 30_000);

  it("follows the tip", async () => {
    const f = new Follower();
    const tip = await f.tip();
    expect(tip).toBeGreaterThan(5788440);
  }, 30_000);
});
