import { TESTNET } from "@shipyard-me/sdk";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export type NetworkStatus = {
  status: "ok" | "slow" | "down";
  chainId: string;
  evmChainId: number | null;
  height: number | null;
  blockTime: string | null;
  latencyMs: number | null;
  checkedAt: string;
};

/** Over this the pill turns amber. ME's gateways normally answer /status in 1 to 3 seconds. */
const SLOW_MS = 4_000;
/** Blocks come every few seconds; a head this old means the chain or the node is stalled. */
const STALE_S = 90;

export async function GET() {
  const base = { chainId: TESTNET.chainId, evmChainId: TESTNET.evmChainId, checkedAt: new Date().toISOString() };
  let body: NetworkStatus;
  const t0 = performance.now();
  try {
    // ME's gateways refuse requests that carry no User-Agent.
    const res = await fetch(`${TESTNET.rpc}/status`, {
      headers: { accept: "application/json", "user-agent": "me-testnet-client" },
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    const latencyMs = Math.round(performance.now() - t0);
    if (!res.ok) throw new Error(`status ${res.status}`);
    const sync = (await res.json())?.result?.sync_info;
    const height = Number(sync?.latest_block_height);
    const blockTime = typeof sync?.latest_block_time === "string" ? sync.latest_block_time : null;
    if (!Number.isFinite(height) || !blockTime) throw new Error("no sync_info");
    const ageS = (Date.now() - Date.parse(blockTime)) / 1000;
    const slow = latencyMs > SLOW_MS || ageS > STALE_S || sync.catching_up === true;
    body = { ...base, status: slow ? "slow" : "ok", height, blockTime, latencyMs };
  } catch {
    body = { ...base, status: "down", height: null, blockTime: null, latencyMs: null };
  }
  return NextResponse.json(body, {
    headers: { "cache-control": "public, s-maxage=15, stale-while-revalidate=45" },
  });
}
