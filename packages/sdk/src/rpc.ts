import { ShipyardError } from "./errors.ts";
import { joinUrl, requestJson, type HttpOptions } from "./http.ts";
import { TESTNET, type Network } from "./networks.ts";

/** CometBFT RPC (port 26657 behind HTTPS on testnet). */
export class RpcClient {
  constructor(
    readonly net: Network = TESTNET,
    readonly opts: HttpOptions = {},
  ) {}

  private async call<T>(path: string): Promise<T> {
    const r = await requestJson(joinUrl(this.net.rpc, path), {}, this.opts);
    const b = r.body as { result?: T; error?: { message?: string; data?: string } } | null;
    if (r.status !== 200 || !b || b.error) {
      throw new ShipyardError("HTTP", `RPC ${path} failed: ${b?.error?.data ?? b?.error?.message ?? r.status}`, r.status, r.body);
    }
    return b.result as T;
  }

  async status(): Promise<{ network: string; version: string; latestHeight: number; latestTime: string; catchingUp: boolean }> {
    const s = await this.call<any>("/status");
    return {
      network: String(s.node_info?.network ?? ""),
      version: String(s.node_info?.version ?? ""),
      latestHeight: Number(s.sync_info?.latest_block_height ?? 0),
      latestTime: String(s.sync_info?.latest_block_time ?? ""),
      catchingUp: Boolean(s.sync_info?.catching_up),
    };
  }

  async blockTime(height?: number): Promise<string> {
    const b = await this.call<any>(height ? `/block?height=${height}` : "/block");
    return String(b.block?.header?.time ?? "");
  }
}
