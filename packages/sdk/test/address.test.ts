import { describe, expect, it } from "vitest";
import { convertAddress, isAddressLike, isEvmAddress, isMe1, sameAccount, toEvm, toMe1 } from "../src/index.ts";

const EVM = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

describe("address conversion", () => {
  it("me1 and 0x are the same 20 bytes", () => {
    const { me1, evm } = convertAddress(EVM.toLowerCase());
    expect(evm).toBe(EVM);
    expect(me1).toMatch(/^me1[02-9ac-hj-np-z]{38}$/);
    expect(toEvm(me1)).toBe(EVM);
    expect(toMe1(me1)).toBe(me1);
    expect(sameAccount(me1, EVM)).toBe(true);
    expect(isMe1(me1) && isEvmAddress(EVM) && isAddressLike(me1)).toBe(true);
  });

  it("rejects other prefixes and junk", () => {
    expect(isMe1("cosmos1w508d6qejxtdg4y5r3zarvary0c5xw7kq5y0c5")).toBe(false);
    expect(isAddressLike(42)).toBe(false);
    expect(() => toMe1("0x12")).toThrow(/not a me1 or 0x/);
    expect(sameAccount("x", EVM)).toBe(false);
  });
});
