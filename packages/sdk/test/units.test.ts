import { describe, expect, it } from "vitest";
import { formatMec, mecToUmec, umecToMec } from "../src/index.ts";

describe("MEC and umec at 8 decimals", () => {
  it("converts exactly", () => {
    expect(mecToUmec("1")).toBe(100_000_000n);
    expect(mecToUmec("1.5")).toBe(150_000_000n);
    expect(mecToUmec("0.00000001")).toBe(1n);
    expect(mecToUmec(".5")).toBe(50_000_000n);
    expect(mecToUmec(2)).toBe(200_000_000n);
    expect(mecToUmec(0.1)).toBe(10_000_000n);
    expect(mecToUmec(3n)).toBe(300_000_000n);
    expect(mecToUmec("-1.25")).toBe(-125_000_000n);
    expect(umecToMec(150_000_000n)).toBe("1.5");
    expect(umecToMec("12345")).toBe("0.00012345");
    expect(umecToMec(0)).toBe("0");
    expect(umecToMec(-1n)).toBe("-0.00000001");
    expect(formatMec(100_000_000n)).toBe("1 MEC");
  });

  it("refuses 18-decimal style amounts instead of rounding", () => {
    expect(() => mecToUmec("0.000000001")).toThrow(/8 decimals/);
    expect(() => mecToUmec("abc")).toThrow();
    expect(() => mecToUmec("")).toThrow();
    expect(() => mecToUmec(".")).toThrow();
    expect(() => mecToUmec(Number.NaN)).toThrow();
  });

  it("round-trips", () => {
    for (const s of ["0", "1", "123.45678901", "0.1"]) expect(umecToMec(mecToUmec(s))).toBe(s);
  });
});
