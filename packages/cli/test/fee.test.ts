import { describe, expect, it } from "vitest";
import { meFee } from "../src/commands/deploy.ts";

describe("meFee", () => {
  it("never goes under ME's 10,000 umec floor", () => {
    // a real instantiate: CosmJS "auto" paid 7644umec and ME refused it
    expect(meFee(273_000)).toMatchObject({ amount: [{ denom: "umec", amount: "10000" }], gas: "382200" });
  });

  it("uses gas x 1.4 x 0.02umec above the floor", () => {
    expect(meFee(7_221_970)).toMatchObject({ amount: [{ denom: "umec", amount: "202216" }], gas: "10110758" });
  });
});

describe("withRetry", () => {
  it("retries a dropped connection, then gives up", async () => {
    const { withRetry } = await import("../src/commands/deploy.ts");
    let n = 0;
    const flaky = async () => {
      if (++n < 3) throw new TypeError("fetch failed");
      return "ok";
    };
    expect(await withRetry(flaky, 3, 1)).toBe("ok");
    let m = 0;
    await expect(withRetry(async () => { m++; throw new TypeError("fetch failed"); }, 3, 1)).rejects.toThrow("fetch failed");
    expect(m).toBe(3);
  });

  it("does not retry other errors", async () => {
    const { withRetry } = await import("../src/commands/deploy.ts");
    let n = 0;
    await expect(withRetry(async () => { n++; throw new Error("insufficient fee"); }, 3, 1)).rejects.toThrow("insufficient fee");
    expect(n).toBe(1);
  });
});
