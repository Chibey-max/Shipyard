import { bech32 } from "@scure/base";
import { getAddress, isAddress } from "ethers";
import { BECH32_PREFIX } from "./networks.ts";

/** me1... and 0x... are the same 20 bytes in two encodings. Never hash to convert. */
export function isMe1(s: string): boolean {
  try {
    const { prefix, words } = bech32.decode(s as `${string}1${string}`);
    return prefix === BECH32_PREFIX && bech32.fromWords(words).length === 20;
  } catch {
    return false;
  }
}

export function isEvmAddress(s: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(s) && isAddress(s);
}

export function isAddressLike(s: unknown): s is string {
  return typeof s === "string" && (isMe1(s) || isEvmAddress(s));
}

export function addressBytes(s: string): Uint8Array {
  if (isEvmAddress(s)) return Uint8Array.from(Buffer.from(s.slice(2), "hex"));
  if (isMe1(s)) return Uint8Array.from(bech32.fromWords(bech32.decode(s as `${string}1${string}`).words));
  throw new Error(`not a me1 or 0x address: ${s}`);
}

export function toMe1(s: string): string {
  return bech32.encode(BECH32_PREFIX, bech32.toWords(addressBytes(s)));
}

/** Checksummed 0x address. */
export function toEvm(s: string): string {
  return getAddress("0x" + Buffer.from(addressBytes(s)).toString("hex"));
}

export function sameAccount(a: string, b: string): boolean {
  try {
    return Buffer.from(addressBytes(a)).equals(Buffer.from(addressBytes(b)));
  } catch {
    return false;
  }
}

/** Both encodings of an address. */
export function convertAddress(s: string): { me1: string; evm: string } {
  return { me1: toMe1(s), evm: toEvm(s) };
}
