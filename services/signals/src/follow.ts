// Follows new ME Hub blocks over CometBFT RPC (SIG-03). Blocks arrive about every 5 seconds; polling
// every 3 keeps alerts well inside 30 seconds of the block. After downtime it skips ahead rather than
// replaying old blocks, because a late alert is worth less than a timely one.
import { TESTNET, type Network } from "@shipyard-me/sdk";
import { summarize, type TxSummary } from "./block.ts";

export interface FollowOptions {
  net?: Network;
  fetch?: typeof fetch;
  /** at most this many blocks behind the tip before skipping ahead (default 6, about 30 seconds) */
  maxLag?: number;
}

export class Follower {
  readonly net: Network;
  private last = 0;
  private readonly f: typeof fetch;
  private readonly maxLag: number;

  constructor(opts: FollowOptions = {}) {
    this.net = opts.net ?? TESTNET;
    this.f = opts.fetch ?? fetch;
    this.maxLag = opts.maxLag ?? 6;
  }

  private async rpc<T>(path: string): Promise<T> {
    const res = await this.f(`${this.net.rpc}${path}`, { headers: { "user-agent": "shipyard-signals" }, signal: AbortSignal.timeout(10_000) });
    const b = (await res.json()) as { result?: T; error?: { data?: string; message?: string } };
    if (!res.ok || !b.result) throw new Error(`RPC ${path}: ${b.error?.data ?? b.error?.message ?? res.status}`);
    return b.result;
  }

  async tip(): Promise<number> {
    const s = await this.rpc<{ sync_info: { latest_block_height: string } }>("/status");
    return Number(s.sync_info.latest_block_height);
  }

  async block(height: number): Promise<{ time: string; txs: TxSummary[] }> {
    const [b, r] = await Promise.all([
      this.rpc<{ block: { header: { time: string }; data: { txs: string[] | null } } }>(`/block?height=${height}`),
      this.rpc<{ txs_results: { code: number; events: never[] }[] | null }>(`/block_results?height=${height}`),
    ]);
    const txs = b.block.data.txs ?? [];
    return { time: b.block.header.time, txs: summarize(height, txs, r.txs_results ?? []) };
  }

  /** Fills in the address of new EVM contracts from their receipts. */
  async enrich(txs: TxSummary[]): Promise<void> {
    const rpc = this.net.evmRpc;
    if (!rpc) return;
    for (const d of txs.flatMap((t) => t.deploys)) {
      if (d.vm !== "evm" || d.contract || !d.ethHash) continue;
      try {
        const res = await this.f(rpc, { method: "POST", headers: { "content-type": "application/json", "user-agent": "shipyard-signals" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getTransactionReceipt", params: [d.ethHash] }), signal: AbortSignal.timeout(10_000) });
        const b = (await res.json()) as { result?: { contractAddress?: string } };
        if (b.result?.contractAddress) d.contract = b.result.contractAddress;
      } catch {
        // the alert still goes out, without the address
      }
    }
  }

  /** New blocks since the last call, oldest first. The first call starts at the tip. */
  async next(): Promise<{ height: number; time: string; txs: TxSummary[] }[]> {
    const tip = await this.tip();
    if (!this.last || tip - this.last > this.maxLag) this.last = tip - 1;
    const out = [];
    while (this.last < tip) {
      const b = await this.block(this.last + 1);
      await this.enrich(b.txs);
      this.last++;
      out.push({ height: this.last, ...b });
    }
    return out;
  }

  get height(): number {
    return this.last;
  }
}
