import { toMe1 } from "./address.ts";

/** An ME ID as ME Hub's x/did module reports it. */
export interface MeIdRecord {
  did: string;
  address: string;
  active: boolean;
  /** 0 none, 1 Real-Person, 2 Advanced, up to 5 */
  level: number;
  /** linked EVM sub-account, or "" */
  subAccount: string;
}

export interface Transfer {
  txHash: string;
  height: number;
  /** unix seconds */
  time: number;
}

export interface TransferQuery {
  from: string;
  to: string;
  amountUmec: bigint;
  memo: string;
  /** unix seconds; only transfers at or after this time count */
  after: number;
  /** unix seconds; only transfers at or before this time count */
  before: number;
}

export class HubError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HubError";
  }
}

type Fetch = typeof fetch;

const LEVELS: Record<string, number> = {
  KYC_LEVEL_NONE: 0,
  KYC_LEVEL_ONE: 1,
  KYC_LEVEL_TWO: 2,
  KYC_LEVEL_THREE: 3,
  KYC_LEVEL_FOUR: 4,
  KYC_LEVEL_FIVE: 5,
};

/** Parses a level given as an enum name (KYC_LEVEL_ONE) or a number. */
export function parseLevel(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    if (/^\d+$/.test(v)) return Number(v);
    if (v in LEVELS) return LEVELS[v]!;
  }
  return 0;
}

export function parseActive(v: unknown): boolean {
  return v === "DID_STATUS_ACTIVE" || v === 1 || v === "1";
}

/** "DID not found" is ME's way of saying "no ME ID": codespace did, code 111. */
export function isDidNotFound(body: unknown, text: string): boolean {
  const t = text.toLowerCase();
  if (t.includes("did not found")) return true;
  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    if (Number(b.code) === 111 && String(b.codespace ?? "did") === "did") return true;
  }
  return t.includes("codespace: did") && t.includes("code: 111");
}

/** Reads ME Hub over its REST API. Every signer runs its own client against its own endpoint. */
export class HubClient {
  constructor(
    readonly baseUrl: string,
    // A wrapper, not `fetch` itself: Cloudflare Workers throws "Illegal invocation" when the global
    // fetch is called as a method of another object.
    private readonly fetchImpl: Fetch = (input, init) => fetch(input, init),
    private readonly timeoutMs = 8000,
  ) {}

  private async get(path: string): Promise<{ status: number; text: string; body: unknown }> {
    let res: Response;
    try {
      res = await this.fetchImpl(this.baseUrl.replace(/\/$/, "") + path, {
        // ME's gateways answer 403 to requests without a User-Agent, which Workers does not add.
        headers: { accept: "application/json", "user-agent": "shipyard-attester/0.1.0" },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (e) {
      throw new HubError(`ME Hub unreachable: ${(e as Error).message}`);
    }
    const text = await res.text();
    let body: unknown = null;
    try {
      body = JSON.parse(text);
    } catch {
      /* not JSON */
    }
    return { status: res.status, text, body };
  }

  /** The ME ID of a main address, or null when it has none. Any other failure throws. */
  async meId(address: string): Promise<MeIdRecord | null> {
    const me1 = toMe1(address);
    const { status, text, body } = await this.get(`/metaearth/did/did?address=${me1}`);
    if (status !== 200) {
      if (isDidNotFound(body, text)) return null;
      throw new HubError(`ME ID query failed (${status}): ${text.slice(0, 200)}`);
    }
    const b = (body ?? {}) as Record<string, unknown>;
    const info = (b.info ?? b.didInfo ?? b.did_info) as Record<string, unknown> | undefined;
    if (!info || typeof info !== "object") throw new HubError("ME ID response has no info");
    const did = String(info.did ?? "");
    if (!did) return null;
    return {
      did,
      address: String(info.address ?? me1),
      active: parseActive(info.status),
      level: parseLevel(info.kycLevel ?? info.kyc_level),
      subAccount: String(info.sub_account ?? info.subAccount ?? ""),
    };
  }

  /**
   * Finds a successful bank send matching the query. Uses `events=` (Cosmos SDK 0.47, which
   * ME Hub's wasmd 0.43 runs on) and falls back to `query=` (SDK 0.50+). Searches on
   * `transfer.sender`: on ME testnet `transfer.recipient` plus `message.sender` returns nothing.
   */
  async findTransfer(q: TransferQuery): Promise<Transfer | null> {
    const to = toMe1(q.to);
    const from = toMe1(q.from);
    const tail = "&order_by=ORDER_BY_DESC&pagination.limit=50&limit=50";
    const events =
      `?events=${encodeURIComponent(`transfer.recipient='${to}'`)}` +
      `&events=${encodeURIComponent(`transfer.sender='${from}'`)}`;
    let r = await this.get(`/cosmos/tx/v1beta1/txs${events}${tail}`);
    if (r.status !== 200) {
      const query = `?query=${encodeURIComponent(`transfer.recipient='${to}' AND transfer.sender='${from}'`)}`;
      r = await this.get(`/cosmos/tx/v1beta1/txs${query}${tail}`);
    }
    if (r.status !== 200) throw new HubError(`transaction search failed (${r.status}): ${r.text.slice(0, 200)}`);
    const body = (r.body ?? {}) as { tx_responses?: unknown[]; txs?: unknown[] };
    for (const raw of body.tx_responses ?? []) {
      const t = raw as Record<string, any>;
      if (Number(t.code ?? 0) !== 0) continue;
      const time = Math.floor(Date.parse(String(t.timestamp)) / 1000);
      if (!Number.isFinite(time) || time < q.after || time > q.before) continue;
      const txBody = t.tx?.body ?? {};
      if (String(txBody.memo ?? "") !== q.memo) continue;
      const msgs: any[] = txBody.messages ?? [];
      const hit = msgs.some(
        (m) =>
          m?.["@type"] === "/cosmos.bank.v1beta1.MsgSend" &&
          m.from_address === from &&
          m.to_address === to &&
          Array.isArray(m.amount) &&
          m.amount.length === 1 &&
          m.amount[0].denom === "umec" &&
          BigInt(m.amount[0].amount) === q.amountUmec,
      );
      if (hit) return { txHash: String(t.txhash), height: Number(t.height), time };
    }
    return null;
  }

  /** Cheap liveness probe for /health. */
  async ping(): Promise<boolean> {
    try {
      const r = await this.get("/cosmos/base/tendermint/v1beta1/node_info");
      return r.status === 200;
    } catch {
      return false;
    }
  }
}
