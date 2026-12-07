import { ShipyardError } from "./errors.ts";

export type Fetch = typeof fetch;

export interface HttpOptions {
  fetch?: Fetch;
  timeoutMs?: number;
}

export interface JsonResult {
  status: number;
  body: unknown;
  text: string;
}

/**
 * ME's public gateways are slow (ME ID reads take about 4 seconds) and now and then time out,
 * so reads get 15 seconds and one retry. Writes are never retried.
 */
export async function requestJson(url: string, init: RequestInit = {}, opts: HttpOptions = {}): Promise<JsonResult> {
  const f = opts.fetch ?? fetch;
  const attempts = !init.method || init.method === "GET" ? 2 : 1;
  let res: Response | undefined;
  for (let i = 1; !res; i++) {
    try {
      res = await f(url, {
        ...init,
        headers: { accept: "application/json", ...(init.body ? { "content-type": "application/json" } : {}), ...init.headers },
        signal: AbortSignal.timeout(opts.timeoutMs ?? 15_000),
      });
    } catch (e) {
      if (i < attempts) continue;
      throw new ShipyardError("UNREACHABLE", `${new URL(url).host} unreachable: ${(e as Error).message}`);
    }
  }
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }
  return { status: res.status, body, text };
}

export function joinUrl(base: string, path: string): string {
  return base.replace(/\/$/, "") + path;
}
