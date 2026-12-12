import { Signature, getAddress, hexlify, randomBytes, recoverAddress } from "ethers";
import { ShipyardError } from "./errors.ts";
import { joinUrl, requestJson, type HttpOptions } from "./http.ts";

export interface MeIdAttestation {
  subject: string;
  didHash: string;
  kycLevel: number;
  issuedAt: number;
  expiresAt: number;
  nonce: string;
}

export interface SignedAttestation {
  signer: string;
  signature: string;
  digest: string;
  attestation: MeIdAttestation;
  domain: { name: string; version: string; chainId: number; verifyingContract: string };
  txHash?: string;
}

export type Proof =
  | { type: "personal_sign"; signature: string }
  | { type: "keplr"; signature: string; pubKey: string }
  | { type: "transfer" };

export interface AttestRequest {
  address: string;
  subject?: string;
  main?: string;
  minLevel?: number;
  nonce: string;
  issuedAt: number;
  proof: Proof;
}

export interface Challenge {
  message: string;
  transfer: { to: string; amountUmec: string; amountMec: string; memo: string; expiresAt: number } | null;
}

export interface SignerHealth {
  url: string;
  up: boolean;
  signer?: string;
  name?: string;
  error?: string;
}

export interface AttestResult {
  attestation: MeIdAttestation;
  /** valid signatures, sorted by signer address as MeIdRegistry needs */
  signatures: string[];
  signers: string[];
  /** signers that failed, with the reason */
  failures: { url: string; code: string; message: string }[];
}

export class AttestError extends ShipyardError {
  constructor(
    message: string,
    readonly failures: { url: string; code: string; message: string }[],
  ) {
    super("ATTEST", message);
  }
}

/** Client for Shipyard's three attesters (2 of 3) and the relayer. */
export class AttestClient {
  constructor(
    readonly signerUrls: string[],
    readonly opts: HttpOptions & { threshold?: number; relayerUrl?: string } = {},
  ) {
    if (signerUrls.length === 0) throw new ShipyardError("INPUT", "at least one signer URL is needed");
  }

  get threshold(): number {
    return this.opts.threshold ?? 2;
  }

  /** A fresh nonce and issuedAt for one verification. */
  static session(nowMs = Date.now()): { nonce: string; issuedAt: number } {
    return { nonce: hexlify(randomBytes(32)), issuedAt: Math.floor(nowMs / 1000) - 5 };
  }

  async health(): Promise<SignerHealth[]> {
    return Promise.all(
      this.signerUrls.map(async (url) => {
        try {
          const r = await requestJson(joinUrl(url, "/health"), {}, { ...this.opts, timeoutMs: this.opts.timeoutMs ?? 5000 });
          const b = r.body as Record<string, any> | null;
          return { url, up: r.status === 200 && !!b?.ok, signer: b?.signer, name: b?.name };
        } catch (e) {
          return { url, up: false, error: (e as Error).message };
        }
      }),
    );
  }

  /** The message to sign (MetaMask, Keplr) or the transfer to send (ME Pass). */
  async challenge(address: string, nonce: string, issuedAt: number): Promise<Challenge> {
    let last: unknown;
    for (const url of this.signerUrls) {
      try {
        const q = new URLSearchParams({ address, nonce, issuedAt: String(issuedAt) });
        const r = await requestJson(joinUrl(url, `/challenge?${q}`), {}, this.opts);
        if (r.status === 200) return r.body as Challenge;
        last = r.text;
      } catch (e) {
        last = e;
      }
    }
    throw new ShipyardError("ATTEST", `no signer answered the challenge: ${String((last as Error)?.message ?? last)}`);
  }

  /**
   * Asks every signer in parallel and returns once `threshold` agree on the same statement.
   * A signer that is down or refuses is reported in `failures`; the first refusal reason is
   * the one to show the user (for example NO_ME_ID or LEVEL_TOO_LOW).
   */
  async attest(req: AttestRequest): Promise<AttestResult> {
    const failures: AttestResult["failures"] = [];
    const ok: SignedAttestation[] = [];
    await Promise.all(
      this.signerUrls.map(async (url) => {
        try {
          const r = await requestJson(joinUrl(url, "/attest"), { method: "POST", body: JSON.stringify(req) }, this.opts);
          const b = r.body as any;
          if (r.status !== 200) {
            failures.push({ url, code: b?.error?.code ?? `HTTP_${r.status}`, message: b?.error?.message ?? r.text.slice(0, 200) });
            return;
          }
          const s = b as SignedAttestation;
          if (getAddress(recoverAddress(s.digest, s.signature)) !== getAddress(s.signer)) {
            failures.push({ url, code: "BAD_SIGNATURE", message: "signature does not match the signer" });
            return;
          }
          ok.push(s);
        } catch (e) {
          failures.push({ url, code: "UNREACHABLE", message: (e as Error).message });
        }
      }),
    );
    // group by digest: only signatures over the identical statement count together
    const byDigest = new Map<string, SignedAttestation[]>();
    for (const s of ok) byDigest.set(s.digest, [...(byDigest.get(s.digest) ?? []), s]);
    const best = [...byDigest.values()].sort((a, b) => b.length - a.length)[0] ?? [];
    const unique = new Map(best.map((s) => [getAddress(s.signer), s]));
    if (unique.size < this.threshold) {
      const reason = failures.find((f) => f.code !== "UNREACHABLE") ?? failures[0];
      throw new AttestError(
        `${unique.size} of ${this.signerUrls.length} signers agreed, need ${this.threshold}${reason ? `: ${reason.code} ${reason.message}` : ""}`,
        failures,
      );
    }
    const sorted = [...unique.entries()].sort(([a], [b]) => (BigInt(a) < BigInt(b) ? -1 : 1));
    return {
      attestation: best[0]!.attestation,
      signatures: sorted.map(([, s]) => Signature.from(s.signature).serialized),
      signers: sorted.map(([a]) => a),
      failures,
    };
  }

  /** Sends the proof to the relayer, which pays for MeIdRegistry.submit. */
  async relay(result: Pick<AttestResult, "attestation" | "signatures">, relayerUrl = this.opts.relayerUrl ?? this.signerUrls[0]!) {
    const r = await requestJson(
      joinUrl(relayerUrl, "/relay"),
      { method: "POST", body: JSON.stringify({ attestation: result.attestation, signatures: result.signatures }) },
      { ...this.opts, timeoutMs: this.opts.timeoutMs ?? 60_000 },
    );
    const b = r.body as any;
    if (r.status !== 200) throw new ShipyardError("ATTEST", `relay failed: ${b?.error?.code ?? r.status} ${b?.error?.message ?? ""}`.trim(), r.status, b);
    return b as { txHash: string; signers: string[] };
  }
}
