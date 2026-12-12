import { bech32 } from "@scure/base";
import { getAddress, isAddress } from "ethers";

/** ME's bech32 prefix. me1... and 0x... are the same 20 bytes in two encodings. */
export const ME_PREFIX = "me";

export function isMe1(s: string): boolean {
  try {
    const { prefix, words } = bech32.decode(s as `${string}1${string}`);
    return prefix === ME_PREFIX && bech32.fromWords(words).length === 20;
  } catch {
    return false;
  }
}

export function isEvm(s: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(s) && isAddress(s);
}

/** The 20 account bytes behind a me1 or 0x address. Throws on anything else. */
export function accountBytes(s: string): Uint8Array {
  if (isEvm(s)) return Uint8Array.from(Buffer.from(s.slice(2), "hex"));
  if (isMe1(s)) {
    const { words } = bech32.decode(s as `${string}1${string}`);
    return Uint8Array.from(bech32.fromWords(words));
  }
  throw new Error(`not a me1 or 0x address: ${s}`);
}

export function toMe1(s: string): string {
  return bech32.encode(ME_PREFIX, bech32.toWords(accountBytes(s)));
}

/** Checksummed 0x form. */
export function toEvm(s: string): string {
  return getAddress("0x" + Buffer.from(accountBytes(s)).toString("hex"));
}

/** True when both strings name the same 20-byte account, in either encoding. */
export function sameAccount(a: string, b: string): boolean {
  if (!a || !b) return false;
  try {
    return Buffer.from(accountBytes(a)).equals(Buffer.from(accountBytes(b)));
  } catch {
    return false;
  }
}

export function isAccount(s: unknown): s is string {
  return typeof s === "string" && (isEvm(s) || isMe1(s));
}
