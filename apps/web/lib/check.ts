import { cache } from "react";
import { decodeFunctionResult, encodeFunctionData, parseAbi } from "viem";
import { convertAddress, isAddressLike, readMeId, RestClient, sameAccount, TESTNET, type FixedDepositSummary, type MeId } from "@shipyard-me/sdk";
import { CONTRACTS, evmBatch, hubRest } from "./chain";

/** The ME gateways refuse requests without a user agent: send a generic one. */
const withUa: typeof fetch = (url, init) => fetch(url, { ...init, headers: { ...(init?.headers as Record<string, string>), "user-agent": "me-testnet-client" }, cache: "no-store" });
const HTTP = { fetch: withUa, timeoutMs: 12_000 };

export type Addresses = { me1: string; evm: string };

/** Both formats of a pasted address, or null when it is not an me1 or 0x address. */
export function parseAddress(input: string): Addresses | null {
  const s = input.trim();
  if (!isAddressLike(s)) return null;
  try {
    return convertAddress(s);
  } catch {
    return null;
  }
}

export type HubResult =
  | { ok: true; meId: MeId; linkedTo: { main: string; meId: MeId } | null }
  | { ok: false; error: string };

type DidInfo = { did: string; address: string; status: string; kycLevel: string; sub_account?: string };

// Every ME ID on testnet, kept for five minutes: ME's query cannot go from a sub-account to its
// main address (docs/findings.md, section 2), so Check finds the link in this list.
let infos: { at: number; list: DidInfo[] } | null = null;
async function allDidInfos(): Promise<DidInfo[]> {
  if (infos && Date.now() - infos.at < 5 * 60_000) return infos.list;
  const b = await hubRest<{ infos?: DidInfo[] }>("/metaearth/did/did_infos?pagination.limit=1000", 15_000);
  infos = { at: Date.now(), list: b.infos ?? [] };
  return infos.list;
}

const LEVELS: Record<string, number> = { KYC_LEVEL_NONE: 0, KYC_LEVEL_ONE: 1, KYC_LEVEL_TWO: 2, KYC_LEVEL_THREE: 3 };

const failure = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e);
  return /unreachable|timeout|aborted|fetch failed/i.test(m) ? "The ME testnet did not answer in time." : `The ME Hub returned an error: ${m.slice(0, 160)}`;
};

/** The ME ID as ME Hub reports it, plus the main account when this address is a linked sub-account. */
export const readHub = cache(async (me1: string): Promise<HubResult> => {
  try {
    const meId = await readMeId(me1, TESTNET, HTTP);
    if (meId.status !== "none") return { ok: true, meId, linkedTo: null };
    const main = (await allDidInfos()).find((i) => i.sub_account && sameAccount(i.sub_account, me1));
    if (!main) return { ok: true, meId, linkedTo: null };
    return {
      ok: true,
      meId,
      linkedTo: {
        main: main.address,
        meId: { address: main.address, did: main.did, status: main.status === "DID_STATUS_ACTIVE" ? "active" : "inactive", level: LEVELS[main.kycLevel] ?? 0, subAccount: main.sub_account ?? "" },
      },
    };
  } catch (e) {
    console.error("[check] hub read failed", me1, e instanceof Error ? e.message : e);
    return { ok: false, error: failure(e) };
  }
});

export const readDeposits = cache(async (me1: string): Promise<FixedDepositSummary[] | null> => {
  try {
    return await new RestClient(TESTNET, HTTP).fixedDeposits(me1, "ALL_STATE");
  } catch {
    return null;
  }
});

const REGISTRY_ABI = parseAbi([
  "function levelOf(address) view returns (uint8)",
  "function recordOf(address) view returns ((bytes32 didHash, uint8 kycLevel, uint64 issuedAt, uint64 expiresAt))",
  "function revokedAt(address) view returns (uint64)",
]);

export type RegistryResult =
  | { ok: true; level: number; record: { didHash: string; kycLevel: number; issuedAt: number; expiresAt: number } | null; revokedAt: number | null }
  | { ok: false; error: string };

/** What a Solidity contract sees: the proof stored for this address in MeIdRegistry. */
export const readRegistry = cache(async (evm: `0x${string}`): Promise<RegistryResult> => {
  const fns = ["levelOf", "recordOf", "revokedAt"] as const;
  try {
    const outs = (await evmBatch(fns.map((functionName) => ({ method: "eth_call", params: [{ to: CONTRACTS.registry, data: encodeFunctionData({ abi: REGISTRY_ABI, functionName, args: [evm] }) }, "latest"] })))) as `0x${string}`[];
    const [level, rec, revoked] = fns.map((functionName, i) => decodeFunctionResult({ abi: REGISTRY_ABI, functionName, data: outs[i] }));
    const r = rec as { didHash: string; kycLevel: number; issuedAt: bigint; expiresAt: bigint };
    const has = r.expiresAt > 0n;
    return {
      ok: true,
      level: Number(level),
      record: has ? { didHash: r.didHash, kycLevel: Number(r.kycLevel), issuedAt: Number(r.issuedAt), expiresAt: Number(r.expiresAt) } : null,
      revokedAt: Number(revoked) || null,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error && /timeout|aborted/i.test(e.message) ? "The testnet EVM did not answer in time." : "The registry read failed." };
  }
});

const RUST_LEVEL = ["none", "one", "two", "three"];

/** The value the Rust kit's me_id() returns for this address, as JSON. */
export function rustMeId(me1: string, meId: MeId) {
  const exists = meId.status !== "none";
  return {
    did: exists ? meId.did : "",
    address: me1,
    status: meId.status === "active" ? "active" : "inactive",
    kyc_level: exists ? (RUST_LEVEL[meId.level] ?? String(meId.level)) : "none",
    sub_account: meId.subAccount,
  };
}
