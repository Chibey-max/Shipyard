import type { Wallet } from "ethers";
import { isAccount, isEvm, isMe1, sameAccount, toEvm, toMe1 } from "./address.ts";
import { didHash, registryDomain, signAttestation, attestationDigest, type MeIdAttestation } from "./eip712.ts";
import { HubError, type HubClient, type MeIdRecord } from "./hub.ts";
import {
  ownershipMessage,
  transferChallenge,
  verifyKeplr,
  verifyPersonalSign,
} from "./ownership.ts";

export type Proof =
  | { type: "personal_sign"; signature: string }
  | { type: "keplr"; signature: string; pubKey: string }
  | { type: "transfer" };

export interface AttestRequest {
  /** the wallet that proves ownership: 0x for MetaMask, me1 for Keplr and ME Pass */
  address: string;
  /** the EVM address to vouch for; defaults to `address` when that is 0x */
  subject?: string;
  /** main me1 address holding the ME ID, when `address` is its linked sub-account */
  main?: string;
  /** level the app asks for (default 1) */
  minLevel?: number;
  /** 0x + 64 hex, chosen by the client; becomes the attestation nonce */
  nonce: string;
  /** unix seconds, chosen by the client; becomes the attestation issuedAt */
  issuedAt: number;
  proof: Proof;
}

export interface AttestResponse {
  signer: string;
  signature: string;
  digest: string;
  attestation: MeIdAttestation;
  domain: ReturnType<typeof registryDomain>;
}

export type ErrorCode =
  | "BAD_REQUEST"
  | "STALE_REQUEST"
  | "PROOF_INVALID"
  | "TRANSFER_NOT_SEEN"
  | "TRANSFER_DISABLED"
  | "NO_ME_ID"
  | "INACTIVE"
  | "LEVEL_TOO_LOW"
  | "NOT_LINKED"
  | "HUB_ERROR";

const STATUS: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  STALE_REQUEST: 400,
  PROOF_INVALID: 401,
  TRANSFER_NOT_SEEN: 404,
  TRANSFER_DISABLED: 400,
  NO_ME_ID: 404,
  INACTIVE: 403,
  LEVEL_TOO_LOW: 403,
  NOT_LINKED: 403,
  HUB_ERROR: 502,
};

export class AttestError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.status = STATUS[code];
  }
}

export interface AttesterDeps {
  wallet: Wallet;
  hub: HubClient;
  chainId: number;
  registry: string;
  transferAddress: string | null;
  proofTtlSeconds: number;
  maxRequestAgeSeconds: number;
  now?: () => number;
}

export function validate(body: unknown): AttestRequest {
  const b = (body ?? {}) as Record<string, any>;
  const bad = (m: string) => new AttestError("BAD_REQUEST", m);
  if (!isAccount(b.address)) throw bad("address must be a me1 or 0x address");
  if (b.subject !== undefined && !isEvm(b.subject)) throw bad("subject must be a 0x address");
  if (b.main !== undefined && !isMe1(b.main)) throw bad("main must be a me1 address");
  if (typeof b.nonce !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(b.nonce)) throw bad("nonce must be 0x + 64 hex");
  if (!Number.isInteger(b.issuedAt) || b.issuedAt <= 0) throw bad("issuedAt must be unix seconds");
  const minLevel = b.minLevel ?? 1;
  if (!Number.isInteger(minLevel) || minLevel < 1 || minLevel > 5) throw bad("minLevel must be 1 to 5");
  const p = b.proof as Record<string, any> | undefined;
  if (!p || typeof p !== "object") throw bad("proof is required");
  if (p.type === "personal_sign") {
    if (!isEvm(b.address)) throw bad("personal_sign proves a 0x address");
    if (typeof p.signature !== "string") throw bad("proof.signature is required");
  } else if (p.type === "keplr") {
    if (!isMe1(b.address)) throw bad("keplr proves a me1 address");
    if (typeof p.signature !== "string" || typeof p.pubKey !== "string") {
      throw bad("proof.signature and proof.pubKey are required");
    }
  } else if (p.type === "transfer") {
    if (!isMe1(b.address)) throw bad("transfer proves a me1 address");
  } else {
    throw bad("proof.type must be personal_sign, keplr or transfer");
  }
  const subject = b.subject ?? (isEvm(b.address) ? b.address : undefined);
  if (!subject) throw bad("subject (the 0x address to vouch for) is required for me1 proofs");
  return { address: b.address, subject, main: b.main, minLevel, nonce: b.nonce.toLowerCase(), issuedAt: b.issuedAt, proof: p as Proof };
}

async function proveOwnership(req: AttestRequest, deps: AttesterDeps, now: number): Promise<string | undefined> {
  const message = ownershipMessage(req.address, req.nonce, req.issuedAt);
  const p = req.proof;
  if (p.type === "personal_sign") {
    if (!verifyPersonalSign(req.address, message, p.signature)) {
      throw new AttestError("PROOF_INVALID", "signature does not match the address");
    }
    return undefined;
  }
  if (p.type === "keplr") {
    if (!verifyKeplr(req.address, message, p.signature, p.pubKey)) {
      throw new AttestError("PROOF_INVALID", "Keplr signature does not match the address");
    }
    return undefined;
  }
  if (!deps.transferAddress) throw new AttestError("TRANSFER_DISABLED", "this signer has no transfer address");
  const c = transferChallenge(req.address, req.nonce, req.issuedAt);
  const tx = await deps.hub.findTransfer({
    from: req.address,
    to: deps.transferAddress,
    amountUmec: c.amountUmec,
    memo: c.memo,
    after: req.issuedAt,
    before: c.expiresAt,
  });
  if (!tx) {
    throw new AttestError("TRANSFER_NOT_SEEN", "transfer not seen yet", {
      expiresAt: c.expiresAt,
      expired: now > c.expiresAt,
    });
  }
  return tx.txHash;
}

/**
 * Finds the ME ID behind the request and checks that both the proven wallet and the subject
 * belong to it: each must be the main address (same 20 bytes) or its linked sub-account.
 */
async function resolve(req: AttestRequest, hub: HubClient): Promise<MeIdRecord> {
  const main = req.main ?? toMe1(req.address);
  const rec = await hub.meId(main);
  if (!rec) throw new AttestError("NO_ME_ID", "this wallet has no ME ID", { main });
  const linked = (a: string) => sameAccount(a, main) || (rec.subAccount !== "" && sameAccount(a, rec.subAccount));
  if (!linked(req.address)) {
    throw new AttestError("NOT_LINKED", "the wallet is not the main address or its sub-account", { main });
  }
  if (!linked(req.subject!)) {
    throw new AttestError("NOT_LINKED", "the subject is not the main address or its sub-account", { main });
  }
  return rec;
}

/** ATT-01: verify ownership, read the ME ID, check it, and sign the EIP-712 proof. */
export async function attest(body: unknown, deps: AttesterDeps): Promise<AttestResponse & { txHash?: string }> {
  const req = validate(body);
  const now = Math.floor((deps.now ?? Date.now)() / 1000);
  if (req.issuedAt > now) throw new AttestError("STALE_REQUEST", "issuedAt is in the future");
  if (now - req.issuedAt > deps.maxRequestAgeSeconds) {
    throw new AttestError("STALE_REQUEST", "request is too old; start again");
  }

  let txHash: string | undefined;
  let rec: MeIdRecord;
  try {
    txHash = await proveOwnership(req, deps, now);
    rec = await resolve(req, deps.hub);
  } catch (e) {
    if (e instanceof HubError) throw new AttestError("HUB_ERROR", e.message);
    throw e;
  }
  if (!rec.active) throw new AttestError("INACTIVE", "this ME ID is inactive");
  if (rec.level < req.minLevel!) {
    throw new AttestError("LEVEL_TOO_LOW", `ME ID level ${rec.level}, needs ${req.minLevel}`, {
      have: rec.level,
      need: req.minLevel,
    });
  }

  const attestation: MeIdAttestation = {
    subject: toEvm(req.subject!),
    didHash: didHash(rec.did),
    kycLevel: rec.level,
    issuedAt: req.issuedAt,
    expiresAt: req.issuedAt + deps.proofTtlSeconds,
    nonce: req.nonce,
  };
  const domain = registryDomain(deps.chainId, deps.registry);
  const signature = await signAttestation(deps.wallet, domain, attestation);
  return {
    signer: deps.wallet.address,
    signature,
    digest: attestationDigest(domain, attestation),
    attestation,
    domain,
    ...(txHash ? { txHash } : {}),
  };
}
