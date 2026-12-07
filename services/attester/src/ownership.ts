import { secp256k1 } from "@noble/curves/secp256k1.js";
import { ripemd160 } from "@noble/hashes/legacy.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { verifyMessage } from "ethers";
import { bech32 } from "@scure/base";
import { ME_PREFIX, sameAccount, toMe1 } from "./address.ts";

/**
 * The message a wallet signs to prove it controls `address`. Every signer rebuilds it from the
 * request, so all three check the same text without sharing state.
 */
export function ownershipMessage(address: string, nonce: string, issuedAt: number): string {
  return [
    "Shipyard ME ID verification",
    "",
    `Address: ${address}`,
    `Nonce: ${nonce}`,
    `Issued at: ${new Date(issuedAt * 1000).toISOString()}`,
    "",
    "Signing is free and moves no MEC.",
  ].join("\n");
}

/** MetaMask personal_sign (EIP-191). */
export function verifyPersonalSign(address: string, message: string, signature: string): boolean {
  try {
    return sameAccount(verifyMessage(message, signature), address);
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------ Keplr signArbitrary (ADR-36)

function sortedJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(sortedJson).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${sortedJson(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v);
}

/** The amino sign doc Keplr signs for signArbitrary, serialized like CosmJS serializeSignDoc. */
export function adr36SignBytes(signer: string, data: string): Uint8Array {
  const doc = {
    chain_id: "",
    account_number: "0",
    sequence: "0",
    fee: { gas: "0", amount: [] },
    msgs: [
      {
        type: "sign/MsgSignData",
        value: { signer, data: Buffer.from(data, "utf8").toString("base64") },
      },
    ],
    memo: "",
  };
  const json = sortedJson(doc).replace(/&/g, "\\u0026").replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
  return new TextEncoder().encode(json);
}

/** Cosmos secp256k1 address: ripemd160(sha256(compressed pubkey)). */
export function cosmosAddress(pubKey: Uint8Array): string {
  return bech32.encode(ME_PREFIX, bech32.toWords(ripemd160(sha256(pubKey))));
}

/** Ethermint eth_secp256k1 address: last 20 bytes of keccak256(uncompressed pubkey without 0x04). */
export function ethermintAddress(pubKey: Uint8Array): string {
  const point = secp256k1.Point.fromBytes(pubKey).toBytes(false).slice(1);
  return bech32.encode(ME_PREFIX, bech32.toWords(keccak_256(point).slice(12)));
}

/**
 * Keplr `signArbitrary(chainId, signer, data)` returns `{ pub_key: { value }, signature }`, both base64.
 * Accepts both Cosmos secp256k1 (sha256) and Ethermint eth_secp256k1 (keccak256) accounts.
 */
export function verifyKeplr(address: string, message: string, signatureB64: string, pubKeyB64: string): boolean {
  try {
    const pubKey = Uint8Array.from(Buffer.from(pubKeyB64, "base64"));
    const sig = Uint8Array.from(Buffer.from(signatureB64, "base64"));
    if (sig.length !== 64) return false;
    const signer = toMe1(address);
    const bytes = adr36SignBytes(signer, message);
    if (sameAccount(cosmosAddress(pubKey), signer)) {
      return secp256k1.verify(sig, sha256(bytes), pubKey, { prehash: false });
    }
    if (sameAccount(ethermintAddress(pubKey), signer)) {
      return secp256k1.verify(sig, keccak_256(bytes), pubKey, { prehash: false });
    }
    return false;
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------ ME Pass micro-transfer

/** How long after `issuedAt` a micro-transfer may arrive (ATT-02: watched for 10 minutes). */
export const TRANSFER_WINDOW_SECONDS = 600;

export interface TransferChallenge {
  /** one-time code the user puts in the memo */
  memo: string;
  /** exact amount in umec: between 10,000 and 99,999 (0.0001 to 0.00099999 MEC) */
  amountUmec: bigint;
  /** unix seconds after which the transfer no longer counts */
  expiresAt: number;
}

/**
 * Deterministic from the request, so each signer derives the same code and amount on its own
 * and checks the chain independently. The code is not a secret: only the owner of `address` can
 * send from it.
 */
export function transferChallenge(address: string, nonce: string, issuedAt: number): TransferChallenge {
  const h = sha256(new TextEncoder().encode(`shipyard|${toMe1(address)}|${nonce.toLowerCase()}|${issuedAt}`));
  const memo = "SY-" + Buffer.from(h.slice(0, 5)).toString("hex").toUpperCase();
  const n = ((h[5]! << 16) | (h[6]! << 8) | h[7]!) % 90_000;
  return { memo, amountUmec: BigInt(10_000 + n), expiresAt: issuedAt + TRANSFER_WINDOW_SECONDS };
}

/** Formats umec as MEC with 8 decimals. */
export function umecToMec(umec: bigint): string {
  const s = umec.toString().padStart(9, "0");
  return `${s.slice(0, -8)}.${s.slice(-8)}`;
}
