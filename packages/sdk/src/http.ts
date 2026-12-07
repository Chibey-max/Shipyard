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

export async function requestJson(url: string, init: RequestInit = {}, opts: HttpOptions = {}): Promise<JsonResult> {
  const f = opts.fetch ?? fetch;
  let res: Response;
  try {
    res = await f(url, {
      ...init,
      headers: { accept: "application/json", ...(init.body ? { "content-type": "application/json" } : {}), ...init.headers },
      signal: AbortSignal.timeout(opts.timeoutMs ?? 10_000),
    });
  } catch (e) {
    throw new ShipyardError("UNREACHABLE", `${new URL(url).host} unreachable: ${(e as Error).message}`);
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
