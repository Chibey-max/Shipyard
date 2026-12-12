import { toMe1 } from "./address.ts";
import { ShipyardError } from "./errors.ts";
import { joinUrl, requestJson, type HttpOptions } from "./http.ts";
import { DENOM, TESTNET, type Network } from "./networks.ts";

export interface Balance {
  address: string;
  umec: bigint;
  /** other denoms the account holds */
  others: { denom: string; amount: bigint }[];
}

export interface TxSummary {
  hash: string;
  height: number;
  code: number;
  ok: boolean;
  rawLog: string;
  codespace: string;
  gasUsed: number;
  gasWanted: number;
  time: string;
  memo: string;
  messages: { type: string; [k: string]: unknown }[];
}

export interface NodeInfo {
  network: string;
  appVersion: string;
  appCommit: string;
  cosmosSdkVersion: string;
  moniker: string;
}

export interface FixedDepositSummary {
  id: string;
  account: string;
  principal: { denom: string; amount: bigint };
  startTime: string;
  endTime: string;
  term: string;
}

/** Hub REST paths that chain_query may read. Anything else is refused. */
export const ALLOWED_QUERY_PREFIXES = [
  "/cosmos/bank/v1beta1/",
  "/cosmos/auth/v1beta1/",
  "/cosmos/staking/v1beta1/",
  "/cosmos/distribution/v1beta1/",
  "/cosmos/gov/v1beta1/",
  "/cosmos/gov/v1/",
  "/cosmos/base/tendermint/v1beta1/",
  "/cosmos/tx/v1beta1/txs/",
  "/cosmwasm/wasm/v1/",
  "/metaearth/",
] as const;

/** ME Hub REST client (cosmos-sdk gRPC gateway). */
export class RestClient {
  constructor(
    readonly net: Network = TESTNET,
    readonly opts: HttpOptions = {},
  ) {}

  async get(path: string): Promise<unknown> {
    const r = await requestJson(joinUrl(this.net.rest, path), {}, this.opts);
    if (r.status === 404 || (r.status !== 200 && /not found/i.test(r.text))) {
      throw new ShipyardError("NOT_FOUND", `not found: ${path}`, r.status, r.body);
    }
    if (r.status !== 200) throw new ShipyardError("HTTP", `ME Hub returned ${r.status} for ${path}: ${r.text.slice(0, 200)}`, r.status, r.body);
    return r.body;
  }

  /** Raw GET limited to read-only, allow-listed paths (the MCP chain_query tool uses this). */
  async query(path: string): Promise<unknown> {
    if (!path.startsWith("/") || path.includes("..") || !ALLOWED_QUERY_PREFIXES.some((p) => path.startsWith(p))) {
      throw new ShipyardError("INPUT", `path not allowed: ${path}. Allowed: ${ALLOWED_QUERY_PREFIXES.join(", ")}`);
    }
    return this.get(path);
  }

  async balance(address: string): Promise<Balance> {
    const me1 = toMe1(address);
    const body = (await this.get(`/cosmos/bank/v1beta1/balances/${me1}?pagination.limit=200`)) as {
      balances?: { denom: string; amount: string }[];
    };
    const all = body.balances ?? [];
    const mec = all.find((b) => b.denom === DENOM);
    return {
      address: me1,
      umec: BigInt(mec?.amount ?? "0"),
      others: all.filter((b) => b.denom !== DENOM).map((b) => ({ denom: b.denom, amount: BigInt(b.amount) })),
    };
  }

  /**
   * The Cosmos transaction that carried an EVM transaction, found by the `ethereum_tx`
   * event. Returns null while the node has not indexed it yet.
   */
  async cosmosHashForEvmTx(evmHash: string): Promise<string | null> {
    const h = evmHash.startsWith("0x") ? evmHash.toLowerCase() : "0x" + evmHash.toLowerCase();
    if (!/^0x[0-9a-f]{64}$/.test(h)) throw new ShipyardError("INPUT", `not an EVM transaction hash: ${evmHash}`);
    const q = encodeURIComponent(`ethereum_tx.ethereumTxHash='${h}'`);
    const body = (await this.get(`/cosmos/tx/v1beta1/txs?events=${q}`)) as { tx_responses?: { txhash?: string }[] };
    return body.tx_responses?.[0]?.txhash ?? null;
  }

  /**
   * A transaction by its Cosmos hash, or by the EVM hash MetaMask and ethers show. An EVM
   * transaction that reverted is still a successful Cosmos transaction, so its `ethereum_tx` event
   * decides `ok`.
   */
  async tx(hash: string): Promise<TxSummary> {
    const h = hash.replace(/^0x/i, "").toUpperCase();
    if (!/^[0-9A-F]{64}$/.test(h)) throw new ShipyardError("INPUT", `not a transaction hash: ${hash}`);
    let body: { tx_response?: Record<string, any>; tx?: Record<string, any> };
    try {
      body = (await this.get(`/cosmos/tx/v1beta1/txs/${h}`)) as typeof body;
    } catch (e) {
      if (!(e instanceof ShipyardError && e.code === "NOT_FOUND")) throw e;
      const cosmos = await this.cosmosHashForEvmTx(h);
      if (!cosmos) throw e;
      body = (await this.get(`/cosmos/tx/v1beta1/txs/${cosmos}`)) as typeof body;
    }
    const t = body.tx_response;
    if (!t) throw new ShipyardError("BAD_RESPONSE", "no tx_response in answer");
    const txBody = (t.tx ?? body.tx)?.body ?? {};
    const evmFailure = evmTxFailure(t.events);
    return {
      hash: String(t.txhash),
      height: Number(t.height),
      code: Number(t.code ?? 0),
      ok: Number(t.code ?? 0) === 0 && evmFailure === null,
      rawLog: evmFailure ?? String(t.raw_log ?? ""),
      codespace: evmFailure !== null && Number(t.code ?? 0) === 0 ? "evm" : String(t.codespace ?? ""),
      gasUsed: Number(t.gas_used ?? 0),
      gasWanted: Number(t.gas_wanted ?? 0),
      time: String(t.timestamp ?? ""),
      memo: String(txBody.memo ?? ""),
      messages: (txBody.messages ?? []).map((m: Record<string, unknown>) => ({ ...m, type: String(m["@type"] ?? "") })),
    };
  }

  async nodeInfo(): Promise<NodeInfo> {
    const b = (await this.get("/cosmos/base/tendermint/v1beta1/node_info")) as Record<string, any>;
    const d = b.default_node_info ?? {};
    const a = b.application_version ?? {};
    return {
      network: String(d.network ?? ""),
      moniker: String(d.moniker ?? ""),
      appVersion: String(a.version ?? ""),
      appCommit: String(a.git_commit ?? ""),
      cosmosSdkVersion: String(a.cosmos_sdk_version ?? ""),
    };
  }

  async latestHeight(): Promise<number> {
    const b = (await this.get("/cosmos/base/tendermint/v1beta1/blocks/latest")) as Record<string, any>;
    return Number(b.block?.header?.height ?? b.sdk_block?.header?.height ?? 0);
  }

  /** A few chain parameters Doctor and the CLI show. Missing modules are left out. */
  async chainParams(): Promise<Record<string, unknown>> {
    const out: Record<string, unknown> = {};
    const tryGet = async (key: string, path: string) => {
      try {
        out[key] = ((await this.get(path)) as { params?: unknown }).params;
      } catch {
        /* module not exposed on this node */
      }
    };
    await Promise.all([
      tryGet("staking", "/cosmos/staking/v1beta1/params"),
      tryGet("bank", "/cosmos/bank/v1beta1/params"),
      tryGet("wasm", "/cosmwasm/wasm/v1/codes/params"),
    ]);
    return out;
  }

  /** Fixed deposits of an account (REST only; contracts read one by ID, see docs/findings.md). */
  async fixedDeposits(address: string, state: "ALL_STATE" | "NOT_EXPIRED" | "EXPIRED" = "NOT_EXPIRED"): Promise<FixedDepositSummary[]> {
    const me1 = toMe1(address);
    const b = (await this.get(`/metaearth/wstaking/fixed_deposit_by_acct/${me1}/${state}`)) as Record<string, any>;
    const list: any[] = b.FixedDeposit ?? b.fixed_deposit ?? b.fixedDeposit ?? b.FixedDeposits ?? [];
    return list.map((d) => ({
      id: String(d.id),
      account: String(d.account ?? me1),
      principal: { denom: String(d.principal?.denom ?? DENOM), amount: BigInt(d.principal?.amount ?? 0) },
      startTime: String(d.start_time ?? d.startTime ?? ""),
      endTime: String(d.end_time ?? d.endTime ?? ""),
      term: String(d.term ?? ""),
    }));
  }

  async contractInfo(address: string): Promise<unknown> {
    return this.get(`/cosmwasm/wasm/v1/contract/${toMe1(address)}`);
  }

  async smartQuery(address: string, msg: unknown): Promise<unknown> {
    const q = Buffer.from(JSON.stringify(msg)).toString("base64");
    const b = (await this.get(`/cosmwasm/wasm/v1/contract/${toMe1(address)}/smart/${encodeURIComponent(q)}`)) as { data?: unknown };
    return b.data;
  }
}

/** The VM error Ethermint records on the `ethereum_tx` event when an EVM transaction fails, or null. */
function evmTxFailure(events: unknown): string | null {
  if (!Array.isArray(events)) return null;
  for (const ev of events as { type?: string; attributes?: { key?: string; value?: string }[] }[]) {
    if (ev.type !== "ethereum_tx") continue;
    const failed = ev.attributes?.find((a) => a.key === "ethereumTxFailed");
    if (failed) return String(failed.value ?? "") || "EVM execution failed";
  }
  return null;
}
