import { TESTNET } from "@shipyard-me/sdk";

/** The ME gateways refuse requests without a user agent; send a generic one. */
const HEADERS = { "user-agent": "me-testnet-client", "content-type": "application/json" };

/** Live testnet contracts this site reads. */
export const CONTRACTS = {
  registry: "0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F",
  /** block of the registry deploy (cosmos tx E1F171F4...) */
  registryFromBlock: 5_742_663,
  poll: "0x760bBD83154c07A03666e77F59D7BF670271fDc9",
  pollDeployTx: "47C4664A56692087EE8D8A40FC1BB59F39200A21F71D4EC00CEB38DA414A0B86",
} as const;

type RpcReply = { id: number; result?: unknown; error?: { message: string } };

/** POST to the testnet EVM gateway. It drops a request now and then, so a failed one is sent once more. */
async function post(body: unknown, timeoutMs: number): Promise<unknown> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(TESTNET.evmRpc!, { method: "POST", headers: HEADERS, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
      if (!res.ok) throw new Error(`EVM RPC answered ${res.status}`);
      return await res.json();
    } catch (e) {
      if (attempt >= 2 || (e instanceof Error && e.name === "TimeoutError")) throw e;
    }
  }
}

export async function evmRpc<T>(method: string, params: unknown[], timeoutMs = 20_000): Promise<T> {
  const body = (await post({ jsonrpc: "2.0", id: 1, method, params }, timeoutMs)) as RpcReply;
  if (body.error) throw new Error(body.error.message);
  return body.result as T;
}

/** Several calls in one JSON-RPC batch: one round trip to a slow gateway instead of several. */
export async function evmBatch(calls: { method: string; params: unknown[] }[], timeoutMs = 25_000): Promise<unknown[]> {
  const replies = (await post(
    calls.map((c, i) => ({ jsonrpc: "2.0", id: i + 1, ...c })),
    timeoutMs,
  )) as RpcReply[];
  if (!Array.isArray(replies)) throw new Error("EVM RPC did not answer the batch");
  return calls.map((_, i) => {
    const r = replies.find((x) => x.id === i + 1);
    if (!r || r.error) throw new Error(r?.error?.message ?? "missing reply in batch");
    return r.result;
  });
}

/** GET from ME Hub REST, sent once more if the gateway drops it. */
export async function hubRest<T>(path: string, timeoutMs = 15_000): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${TESTNET.rest}${path}`, { headers: HEADERS, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
      if (!res.ok) throw new Error(`Hub REST answered ${res.status}`);
      return (await res.json()) as T;
    } catch (e) {
      if (attempt >= 2) throw e;
    }
  }
}
