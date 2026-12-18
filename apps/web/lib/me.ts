/**
 * Browser-safe ME helpers. The SDK (@shipyard-me/sdk) is the source of truth for these values and
 * runs in server code; its address module needs Node's Buffer and ethers, so client components
 * use this file instead. Keep the two in step.
 */
import { bech32 } from "@scure/base";
import { getAddress } from "viem";

export const TESTNET = {
  chainId: "mechain_400-1",
  evmChainId: 400,
  rest: "https://beta-hub-1317.explorer-testnet.me",
  rpc: "https://beta-hub-26657.explorer-testnet.me",
  evmRpc: "https://beta-hub-8545.explorer-testnet.me",
  explorer: "https://www.explorer-testnet.me",
  faucet: "https://www.mec.me/en-US/faucet",
} as const;

export const DECIMALS = 8;
const PREFIX = "me";

export function isMe1(s: string): boolean {
  try {
    const { prefix, words } = bech32.decode(s as `${string}1${string}`);
    return prefix === PREFIX && bech32.fromWords(words).length === 20;
  } catch {
    return false;
  }
}

export function isEvmAddress(s: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(s);
}

function bytesOf(s: string): Uint8Array {
  if (isEvmAddress(s)) {
    const out = new Uint8Array(20);
    for (let i = 0; i < 20; i++) out[i] = parseInt(s.slice(2 + i * 2, 4 + i * 2), 16);
    return out;
  }
  if (isMe1(s)) return Uint8Array.from(bech32.fromWords(bech32.decode(s as `${string}1${string}`).words));
  throw new Error(`not a me1 or 0x address: ${s}`);
}

/** me1... and 0x... are the same 20 bytes in two encodings. */
export function toMe1(s: string): string {
  return bech32.encode(PREFIX, bech32.toWords(bytesOf(s)));
}

/** Checksummed 0x address. */
export function toEvm(s: string): string {
  const hex = Array.from(bytesOf(s), (b) => b.toString(16).padStart(2, "0")).join("");
  return getAddress(`0x${hex}`);
}

/** Keeps the prefix and the last characters: me1q30g…hxhzl, 0x045e…1a19. */
export function shorten(s: string, head = 6, tail = 5): string {
  if (s.length <= head + tail + 1) return s;
  return `${s.slice(0, head)}…${s.slice(-tail)}`;
}

/** Explorer routes, read from its route table (see the SDK's networks.ts). */
export function explorerTx(hash: string): string {
  return `${TESTNET.explorer}/en-US/transactions/${hash.replace(/^0x/i, "").toUpperCase()}?netType=hub`;
}

/** The explorer resolves me1 addresses only. */
export function explorerAddress(address: string): string {
  // CosmWasm contract addresses are 32-byte me1 strings, so any me1 passes through as it is.
  return `${TESTNET.explorer}/en-US/accountDetails/${address.startsWith("me1") ? address : toMe1(address)}`;
}

export const LEVEL_NAMES: Record<number, string> = { 0: "Unverified", 1: "Real person", 2: "Advanced" };
