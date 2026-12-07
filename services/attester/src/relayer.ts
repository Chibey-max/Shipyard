import { Contract, FetchRequest, JsonRpcProvider, NonceManager, Wallet, getAddress, recoverAddress } from "ethers";
import { isEvm } from "./address.ts";
import { attestationDigest, registryDomain, type MeIdAttestation } from "./eip712.ts";

/** ME's public RPC gateway answers 403 Forbidden to requests without a User-Agent; ethers sends none in Node. */
function withUserAgent(url: string): FetchRequest {
  const req = new FetchRequest(url);
  req.setHeader("user-agent", "shipyard-attester/0.1.0");
  return req;
}

export const REGISTRY_ABI = [
  "function submit((address subject,bytes32 didHash,uint8 kycLevel,uint64 issuedAt,uint64 expiresAt,uint256 nonce) att, bytes[] sigs)",
  "function isAttester(address) view returns (bool)",
  "function threshold() view returns (uint256)",
  "function nonceUsed(uint256) view returns (bool)",
  "function isVerified(address,uint8) view returns (bool)",
  "function levelOf(address) view returns (uint8)",
];

export class RelayError extends Error {
  constructor(
    readonly code: "BAD_REQUEST" | "TOO_FEW_SIGNATURES" | "NONCE_USED" | "SUBMIT_FAILED",
    message: string,
  ) {
    super(message);
  }
}

/**
 * Orders signatures as the registry needs them: drops non-attesters and duplicates, sorts by
 * signer address ascending. Pure apart from the attester lookup.
 */
export async function orderSignatures(
  digest: string,
  sigs: string[],
  isAttester: (a: string) => Promise<boolean>,
): Promise<{ signer: string; signature: string }[]> {
  const bySigner = new Map<string, string>();
  for (const s of sigs) {
    let signer: string;
    try {
      signer = getAddress(recoverAddress(digest, s));
    } catch {
      continue;
    }
    if (bySigner.has(signer) || !(await isAttester(signer))) continue;
    bySigner.set(signer, s);
  }
  return [...bySigner.entries()]
    .sort(([a], [b]) => (BigInt(a) < BigInt(b) ? -1 : 1))
    .map(([signer, signature]) => ({ signer, signature }));
}

/**
 * ATT-03: the relayer wallet pays for submit so users need no MEC.
 * Submits are serialized and nonces tracked locally, so concurrent verifies never reuse an
 * account nonce (ethers otherwise caches eth_getTransactionCount for 250 ms).
 */
export class Relayer {
  readonly wallet: Wallet;
  readonly registry: Contract;
  private readonly signer: NonceManager;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    key: string,
    rpcOrProvider: string | JsonRpcProvider,
    readonly chainId: number,
    readonly registryAddress: string,
  ) {
    const provider =
      typeof rpcOrProvider === "string"
        ? new JsonRpcProvider(withUserAgent(rpcOrProvider), chainId, { staticNetwork: true, cacheTimeout: -1 })
        : rpcOrProvider;
    this.wallet = new Wallet(key, provider);
    this.signer = new NonceManager(this.wallet);
    this.registry = new Contract(registryAddress, REGISTRY_ABI, this.signer);
  }

  submit(att: MeIdAttestation, sigs: string[]): Promise<{ txHash: string; signers: string[] }> {
    const run = this.queue.then(() => this.submitNow(att, sigs));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async submitNow(att: MeIdAttestation, sigs: string[]): Promise<{ txHash: string; signers: string[] }> {
    if (!isEvm(att?.subject) || !Array.isArray(sigs)) throw new RelayError("BAD_REQUEST", "attestation and signatures are required");
    const digest = attestationDigest(registryDomain(this.chainId, this.registryAddress), att);
    const ordered = await orderSignatures(digest, sigs, (a) => this.registry.isAttester!(a));
    const threshold = Number(await this.registry.threshold!());
    if (ordered.length < threshold) {
      throw new RelayError("TOO_FEW_SIGNATURES", `${ordered.length} valid attester signatures, need ${threshold}`);
    }
    if (await this.registry.nonceUsed!(att.nonce)) throw new RelayError("NONCE_USED", "this proof was already submitted");
    const tuple = [att.subject, att.didHash, att.kycLevel, att.issuedAt, att.expiresAt, att.nonce];
    const args = [tuple, ordered.map((o) => o.signature)];
    try {
      await this.registry.submit!.staticCall(...args); // surface the revert reason before paying gas
      const tx = await this.registry.submit!(...args);
      return { txHash: tx.hash as string, signers: ordered.map((o) => o.signer) };
    } catch (e) {
      this.signer.reset(); // re-read the account nonce from the chain next time
      throw new RelayError("SUBMIT_FAILED", (e as { shortMessage?: string }).shortMessage ?? (e as Error).message);
    }
  }
}
