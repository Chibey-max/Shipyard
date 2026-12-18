/**
 * Verify in the browser: Shipyard's three attesters (2 of 3), the relayer, and the wallets that prove
 * ownership. Mirrors @shipyard-me/sdk's AttestClient (packages/sdk/src/attest.ts), which needs Node's
 * Buffer and ethers; this file uses viem and fetch so it runs in a client component. Keep the two in step.
 */
import { getAddress, recoverAddress, toHex } from "viem";
import { TESTNET } from "./me";

/** The three signers, on three hosts with three keys (README, "Attester"). The first is also the relayer. */
export const SIGNERS = [
  { name: "Netlify", url: "https://shipyard-signer-1.netlify.app" },
  { name: "Cloudflare", url: "https://shipyard-attester.shipyard-me-attester.workers.dev" },
  { name: "Vercel", url: "https://shipyard-attester.vercel.app" },
] as const;
/** The Vercel signer also relays proofs to the registry and pays the gas. */
export const RELAYER = SIGNERS[2].url;
export const THRESHOLD = 2;

export type Attestation = { subject: string; didHash: string; kycLevel: number; issuedAt: number; expiresAt: number; nonce: string };
export type Signed = { signer: string; signature: string; digest: string; attestation: Attestation; domain: { name: string; version: string; chainId: number; verifyingContract: string }; txHash?: string };
export type Proof = { type: "personal_sign"; signature: string } | { type: "keplr"; signature: string; pubKey: string } | { type: "transfer" };
export type AttestRequest = { address: string; subject?: string; main?: string; minLevel: number; nonce: string; issuedAt: number; proof: Proof };
export type Challenge = { message: string; transfer: { to: string; amountUmec: string; amountMec: string; memo: string; expiresAt: number } | null };

/** One signer's answer: a checked signature, or why it refused or could not be reached. */
export type SignerAnswer = { name: string; url: string } & ({ ok: true; signed: Signed } | { ok: false; code: string; message: string; extra?: Record<string, unknown> });

/** A fresh nonce and issuedAt for one verification (a few seconds back, so clock skew never makes it "future"). */
export function session(nowMs = Date.now()): { nonce: string; issuedAt: number } {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return { nonce: toHex(b), issuedAt: Math.floor(nowMs / 1000) - 5 };
}

async function json(url: string, init: RequestInit = {}, timeoutMs = 20_000): Promise<{ status: number; body: any }> {
  const res = await fetch(url, { ...init, headers: { "content-type": "application/json", ...(init.headers ?? {}) }, signal: AbortSignal.timeout(timeoutMs) });
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status, body };
}

export type SignerHealth = { name: string; url: string; up: boolean; hub?: string; signer?: string };

/** Each signer's /health?deep=1: up only when it can also read ME Hub (ATT-05). */
export function health(): Promise<SignerHealth[]> {
  return Promise.all(
    SIGNERS.map(async (s) => {
      try {
        const r = await json(`${s.url}/health?deep=1`, {}, 25_000);
        return { ...s, up: r.status === 200 && !!r.body?.ok, hub: r.body?.hub, signer: r.body?.signer };
      } catch {
        return { ...s, up: false };
      }
    }),
  );
}

/** The message to sign, or the ME Pass transfer to send. Every signer returns the same answer, so the first that answers wins. */
export async function challenge(address: string, nonce: string, issuedAt: number): Promise<Challenge> {
  let last = "no signer answered";
  for (const s of SIGNERS) {
    try {
      const q = new URLSearchParams({ address, nonce, issuedAt: String(issuedAt) });
      const r = await json(`${s.url}/challenge?${q}`, {}, 25_000);
      if (r.status === 200 && r.body?.message) return r.body as Challenge;
      last = r.body?.error?.message ?? `HTTP ${r.status}`;
    } catch (e) {
      last = (e as Error).message;
    }
  }
  throw new VerifyError("SIGNERS_DOWN", `No signer answered: ${last}`);
}

/** Asks one signer to attest, and checks that the signature really comes from the signer it names. */
export async function attestOne(s: { name: string; url: string }, req: AttestRequest): Promise<SignerAnswer> {
  try {
    const r = await json(`${s.url}/attest`, { method: "POST", body: JSON.stringify(req) }, 30_000);
    if (r.status !== 200) {
      const e = r.body?.error ?? {};
      const { code, message, ...extra } = e as { code?: string; message?: string };
      return { ...s, ok: false, code: code ?? `HTTP_${r.status}`, message: message ?? "the signer refused", extra };
    }
    const signed = r.body as Signed;
    const who = await recoverAddress({ hash: signed.digest as `0x${string}`, signature: signed.signature as `0x${string}` });
    if (getAddress(who) !== getAddress(signed.signer)) return { ...s, ok: false, code: "BAD_SIGNATURE", message: "the signature does not match the signer" };
    return { ...s, ok: true, signed };
  } catch (e) {
    return { ...s, ok: false, code: "UNREACHABLE", message: (e as Error).message };
  }
}

/** The signatures to send, once `THRESHOLD` signers agree on the same statement (same digest). */
export function agreement(answers: SignerAnswer[]): { attestation: Attestation; signatures: string[]; signers: string[]; digest: string } | null {
  const ok = answers.filter((a): a is SignerAnswer & { ok: true } => a.ok);
  const byDigest = new Map<string, Signed[]>();
  for (const a of ok) byDigest.set(a.signed.digest, [...(byDigest.get(a.signed.digest) ?? []), a.signed]);
  const best = [...byDigest.values()].sort((a, b) => b.length - a.length)[0] ?? [];
  const unique = new Map(best.map((s) => [getAddress(s.signer), s]));
  if (unique.size < THRESHOLD) return null;
  const sorted = [...unique.entries()].sort(([a], [b]) => (BigInt(a) < BigInt(b) ? -1 : 1));
  return { attestation: best[0]!.attestation, signatures: sorted.map(([, s]) => s.signature), signers: sorted.map(([a]) => a), digest: best[0]!.digest };
}

/** The relayer pays for MeIdRegistry.submit, so the user needs no MEC (ATT-03). */
export async function relay(attestation: Attestation, signatures: string[]): Promise<{ txHash: string; signers: string[] }> {
  const r = await json(`${RELAYER}/relay`, { method: "POST", body: JSON.stringify({ attestation, signatures }) }, 90_000);
  if (r.status !== 200) throw new VerifyError(r.body?.error?.code ?? "RELAY_FAILED", r.body?.error?.message ?? `The relayer answered ${r.status}`);
  return r.body as { txHash: string; signers: string[] };
}

export class VerifyError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly extra?: Record<string, unknown>,
  ) {
    super(message);
  }
}

/* ---------------------------------------------------------------- wallets */

export type Eip1193 = { request: (a: { method: string; params?: unknown[] }) => Promise<any>; isMetaMask?: boolean; providers?: Eip1193[] };

export function metamask(): Eip1193 | null {
  const eth = (window as unknown as { ethereum?: Eip1193 }).ethereum;
  if (!eth) return null;
  return eth.providers?.find((p) => p.isMetaMask) ?? eth;
}

const CHAIN_HEX = `0x${TESTNET.evmChainId.toString(16)}`;

/** ME testnet for MetaMask. MEC shows with 18 decimals on the EVM side (1 MEC = 10^8 umec on ME Hub). */
const ADD_CHAIN = {
  chainId: CHAIN_HEX,
  chainName: "ME testnet",
  nativeCurrency: { name: "MEC", symbol: "MEC", decimals: 18 },
  rpcUrls: [TESTNET.evmRpc],
  blockExplorerUrls: [TESTNET.explorer],
};

const rejected = (e: unknown) => (e as { code?: number })?.code === 4001 || /reject|denied|cancel/i.test(String((e as Error)?.message));

export async function connectMetaMask(): Promise<{ address: string; chainOk: boolean }> {
  const p = metamask();
  if (!p) throw new VerifyError("NOT_INSTALLED", "MetaMask is not installed in this browser.");
  try {
    const [a] = (await p.request({ method: "eth_requestAccounts" })) as string[];
    const chain = (await p.request({ method: "eth_chainId" })) as string;
    return { address: getAddress(a!), chainOk: parseInt(chain, 16) === TESTNET.evmChainId };
  } catch (e) {
    if (rejected(e)) throw new VerifyError("REJECTED", "The connection was cancelled in MetaMask.");
    throw e;
  }
}

/** Switches MetaMask to chain 400, adding ME testnet first when MetaMask does not know it. */
export async function switchToMe(): Promise<void> {
  const p = metamask();
  if (!p) throw new VerifyError("NOT_INSTALLED", "MetaMask is not installed in this browser.");
  try {
    await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_HEX }] });
  } catch (e) {
    if ((e as { code?: number })?.code === 4902 || /unrecognized|not been added/i.test(String((e as Error)?.message))) {
      try {
        await p.request({ method: "wallet_addEthereumChain", params: [ADD_CHAIN] });
        return;
      } catch (e2) {
        if (rejected(e2)) throw new VerifyError("REJECTED", "Adding ME testnet was cancelled in MetaMask.");
        throw e2;
      }
    }
    if (rejected(e)) throw new VerifyError("REJECTED", "The network switch was cancelled in MetaMask.");
    throw e;
  }
}

export async function signMetaMask(address: string, message: string): Promise<Proof> {
  const p = metamask();
  if (!p) throw new VerifyError("NOT_INSTALLED", "MetaMask is not installed in this browser.");
  try {
    const signature = (await p.request({ method: "personal_sign", params: [toHex(message), address] })) as string;
    return { type: "personal_sign", signature };
  } catch (e) {
    if (rejected(e)) throw new VerifyError("REJECTED", "Signature rejected. Nothing was sent.");
    throw e;
  }
}

type Keplr = {
  experimentalSuggestChain: (c: unknown) => Promise<void>;
  enable: (id: string) => Promise<void>;
  getKey: (id: string) => Promise<{ bech32Address: string }>;
  signArbitrary: (id: string, signer: string, data: string) => Promise<{ pub_key: { value: string }; signature: string }>;
};
const keplr = () => (window as unknown as { keplr?: Keplr }).keplr ?? null;

const MEC = { coinDenom: "MEC", coinMinimalDenom: "umec", coinDecimals: 8 };
/** ME testnet for Keplr, with Ethereum-style keys so the me1 address matches MetaMask and ME Pass for the same seed. */
const KEPLR_CHAIN = {
  chainId: TESTNET.chainId,
  chainName: "ME testnet",
  rpc: TESTNET.rpc,
  rest: TESTNET.rest,
  bip44: { coinType: 60 },
  bech32Config: { bech32PrefixAccAddr: "me", bech32PrefixAccPub: "mepub", bech32PrefixValAddr: "mevaloper", bech32PrefixValPub: "mevaloperpub", bech32PrefixConsAddr: "mevalcons", bech32PrefixConsPub: "mevalconspub" },
  currencies: [MEC],
  feeCurrencies: [{ ...MEC, gasPriceStep: { low: 0.02, average: 0.02, high: 0.04 } }],
  stakeCurrency: MEC,
  features: ["eth-address-gen", "eth-key-sign"],
};

export async function connectKeplr(): Promise<{ address: string }> {
  const k = keplr();
  if (!k) throw new VerifyError("NOT_INSTALLED", "Keplr is not installed in this browser.");
  try {
    await k.experimentalSuggestChain(KEPLR_CHAIN);
    await k.enable(TESTNET.chainId);
    const key = await k.getKey(TESTNET.chainId);
    return { address: key.bech32Address };
  } catch (e) {
    if (rejected(e)) throw new VerifyError("REJECTED", "The connection was cancelled in Keplr.");
    throw e;
  }
}

export async function signKeplr(address: string, message: string): Promise<Proof> {
  const k = keplr();
  if (!k) throw new VerifyError("NOT_INSTALLED", "Keplr is not installed in this browser.");
  try {
    const r = await k.signArbitrary(TESTNET.chainId, address, message);
    return { type: "keplr", signature: r.signature, pubKey: r.pub_key.value };
  } catch (e) {
    if (rejected(e)) throw new VerifyError("REJECTED", "Signature rejected. Nothing was sent.");
    throw e;
  }
}

/* ---------------------------------------------------------------- what the page reads from the site's API */

export type MeIdView = { did: string; status: "active" | "inactive" | "none"; level: number; subAccount: string };
export type ProofView = { level: number; record: { didHash: string; kycLevel: number; issuedAt: number; expiresAt: number } | null; revokedAt: number | null } | null;
export type Lookup = {
  me1: string;
  evm: string;
  /** the ME ID that counts: this wallet's own, or the main account's when this wallet is its linked sub-account */
  meId: MeIdView | null;
  main: string;
  sub: string | null;
  /** registry proofs by 0x address, for every address this ME ID may vouch for */
  proofs: Record<string, ProofView>;
  error?: string;
};

export async function lookup(address: string): Promise<Lookup> {
  const r = await json(`/api/verify/lookup?address=${encodeURIComponent(address)}`, {}, 40_000);
  if (r.status !== 200) throw new VerifyError(r.body?.code ?? "HUB_ERROR", r.body?.error ?? "The ME testnet did not answer in time.");
  return r.body as Lookup;
}

/** The explorer link for the registry transaction. The explorer opens Cosmos hashes only, so the API resolves it. */
export async function txLink(evmHash: string): Promise<{ href: string | null; cosmos: string | null }> {
  try {
    const r = await json(`/api/verify/tx?hash=${encodeURIComponent(evmHash)}`, {}, 30_000);
    if (r.status === 200) return r.body;
  } catch {}
  return { href: null, cosmos: null };
}

/** What each refusal means for the person verifying. */
export const REASONS: Record<string, { title: string; body: string }> = {
  NO_ME_ID: { title: "This wallet has no ME ID.", body: "An ME ID comes from ME Pass. For testing, the ME faucet's Testnet ME ID tab gives a fresh wallet a level 1 ME ID at once." },
  INACTIVE: { title: "This ME ID is inactive.", body: "ME Hub lists it, but not as active, so no contract may count it. Open ME Pass to reactivate it, then verify again." },
  LEVEL_TOO_LOW: { title: "This ME ID is below the level asked for.", body: "The app asks for a higher level than this ME ID has. Raise the level in ME Pass, then verify again." },
  NOT_LINKED: { title: "This wallet is not linked to that ME ID.", body: "A wallet counts only when it is the ME ID's main address or its linked sub-account. Link it in ME Pass first." },
  PROOF_INVALID: { title: "The signature did not match the wallet.", body: "Sign again from the same account you connected." },
  TRANSFER_NOT_SEEN: { title: "The transfer was not seen in time.", body: "No transfer with this code reached the address within 10 minutes. Start again for a new code." },
  STALE_REQUEST: { title: "This request took too long.", body: "A verification must finish within 15 minutes of starting. Start again." },
  HUB_ERROR: { title: "ME Hub did not answer.", body: "The signers could not read ME testnet just now. That is never counted as verified or as no ME ID. Try again in a minute." },
  RATE_LIMITED: { title: "Too many tries.", body: "The signers limit tries per wallet. Wait a minute and try again." },
  SIGNERS_DOWN: { title: "The signer service is down.", body: "Fewer than 2 of the 3 signers answered, so no proof can be made right now. Try again in a few minutes." },
};
