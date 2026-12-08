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
