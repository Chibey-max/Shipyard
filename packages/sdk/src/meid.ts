import { toMe1 } from "./address.ts";
import { ShipyardError } from "./errors.ts";
import { joinUrl, requestJson, type HttpOptions } from "./http.ts";
import { TESTNET, type Network } from "./networks.ts";

export type MeIdStatus = "active" | "inactive" | "none";

export interface MeId {
  address: string;
  status: MeIdStatus;
  /** 0 when there is no ME ID; only counts when status is "active" */
  level: number;
  did: string;
  /** linked EVM sub-account, or "" */
  subAccount: string;
}

export const LEVEL_NAMES: Record<number, string> = {
  0: "Unverified",
  1: "Real person",
  2: "Advanced",
  3: "Level 3",
  4: "Level 4",
  5: "Level 5",
};

const LEVELS: Record<string, number> = {
  KYC_LEVEL_NONE: 0,
  KYC_LEVEL_ONE: 1,
  KYC_LEVEL_TWO: 2,
  KYC_LEVEL_THREE: 3,
  KYC_LEVEL_FOUR: 4,
  KYC_LEVEL_FIVE: 5,
};

function level(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "string") return /^\d+$/.test(v) ? Number(v) : (LEVELS[v] ?? 0);
  return 0;
}

/** "DID not found" (codespace did, code 111) means "no ME ID". Anything else is an error. */
export function isDidNotFound(body: unknown, text: string): boolean {
  const t = text.toLowerCase();
  if (t.includes("did not found")) return true;
  const b = body as Record<string, unknown> | null;
  if (b && Number(b.code) === 111 && String(b.codespace ?? "did") === "did") return true;
  return t.includes("codespace: did") && t.includes("code: 111");
}

/**
 * Reads an ME ID from ME Hub. ME's query answers for main addresses only: a sub-account reads as
 * "none" here even when it is linked (docs/findings.md, section 2).
 */
export async function readMeId(address: string, net: Network = TESTNET, opts: HttpOptions = {}): Promise<MeId> {
  const me1 = toMe1(address);
  const r = await requestJson(joinUrl(net.rest, `/metaearth/did/did?address=${me1}`), {}, opts);
  if (r.status !== 200) {
    if (isDidNotFound(r.body, r.text)) return { address: me1, status: "none", level: 0, did: "", subAccount: "" };
    throw new ShipyardError("HTTP", `ME ID lookup failed (${r.status}): ${r.text.slice(0, 200)}`, r.status, r.body);
  }
  const b = (r.body ?? {}) as Record<string, any>;
  const info = b.info ?? b.didInfo ?? b.did_info;
  if (!info || typeof info !== "object") throw new ShipyardError("BAD_RESPONSE", "ME ID response has no info");
  const did = String(info.did ?? "");
  if (!did) return { address: me1, status: "none", level: 0, did: "", subAccount: "" };
  const active = info.status === "DID_STATUS_ACTIVE" || info.status === 1 || info.status === "1";
  return {
    address: me1,
    status: active ? "active" : "inactive",
    level: level(info.kycLevel ?? info.kyc_level),
    did,
    subAccount: String(info.sub_account ?? info.subAccount ?? ""),
  };
}

/** True only for an ACTIVE ME ID at or above minLevel. */
export function meetsLevel(id: MeId, minLevel = 1): boolean {
  return id.status === "active" && id.level >= minLevel;
}

export function describeMeId(id: MeId): string {
  if (id.status === "none") return "No ME ID";
  if (id.status === "inactive") return `Inactive ME ID (level ${id.level}, does not count)`;
  return `L${id.level} ${LEVEL_NAMES[id.level] ?? ""}`.trim();
}
