import { describe, expect, it } from "vitest";
import { accountBytes, isEvm, isMe1, sameAccount, toEvm, toMe1 } from "../src/address.ts";

const EVM = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

describe("address conversion", () => {
  it("round-trips 0x and me1 as the same 20 bytes", () => {
    const me1 = toMe1(EVM);
    expect(me1.startsWith("me1")).toBe(true);
    expect(isMe1(me1)).toBe(true);
    expect(toEvm(me1)).toBe(EVM);
    expect(accountBytes(me1)).toEqual(accountBytes(EVM));
    expect(sameAccount(me1, EVM.toLowerCase())).toBe(true);
  });

  it("rejects other prefixes and malformed input", () => {
    expect(isMe1("cosmos1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqnrql8a")).toBe(false);
    expect(isEvm("0x1234")).toBe(false);
    expect(isEvm(EVM)).toBe(true);
    expect(() => toMe1("hello")).toThrow();
    expect(sameAccount("", EVM)).toBe(false);
    expect(sameAccount("junk", EVM)).toBe(false);
  });
});
