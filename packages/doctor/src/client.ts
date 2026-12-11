// A client for the Doctor API (POST /diagnose, DOC-07), and the rules-then-API order the CLI,
// MCP server and bot share, so every surface gives the website's answer.
import type { Fetch } from "@shipyard-me/sdk";
import { diagnoseRules, type DiagnoseRequest, type DiagnoseResponse, type RulesOptions } from "./answer.ts";

/** The hosted Doctor API. SHIPYARD_DOCTOR_URL overrides it. */
export const DEFAULT_DOCTOR_URL = "https://shipyard-doctor.onrender.com";

export type DoctorApi = (req: DiagnoseRequest) => Promise<DiagnoseResponse>;

export class DoctorBusyError extends Error {
  constructor() {
    super("Doctor is busy: its free AI budget is used up for now. Try again in a minute.");
  }
}

/** Asks the Doctor API. Throws DoctorBusyError on 429 and Error on any other failure. */
export function doctorApi(baseUrl: string, fetchImpl: Fetch = fetch, timeoutMs = 45_000): DoctorApi {
  return async (req) => {
    const res = await fetchImpl(new URL("/diagnose", baseUrl).toString(), {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "shipyard-doctor-client" },
      body: JSON.stringify(req),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status === 429) throw new DoctorBusyError();
    if (!res.ok && res.status !== 400) throw new Error(`Doctor API answered ${res.status}`);
    const b = (await res.json()) as Partial<DiagnoseResponse> & { state?: string };
    if (b.state === "busy") throw new DoctorBusyError();
    if (!b.state) throw new Error("Doctor API sent no state");
    return b as DiagnoseResponse;
  };
}

export interface AskOptions extends RulesOptions {
  /** asked only when no rule matches; leave out to stay offline */
  api?: DoctorApi;
}

/**
 * Rules first (instant, offline, no AI cost), then the Doctor API for what no rule knows.
 * If the API is down or busy, the rules answer stands and a step says why.
 */
export async function askDoctor(req: DiagnoseRequest, opts: AskOptions = {}): Promise<DiagnoseResponse> {
  const local = await diagnoseRules(req, opts);
  if (local.state !== "unknown" || !opts.api) return local;
  try {
    return await opts.api(req);
  } catch (e) {
    const note = e instanceof DoctorBusyError ? "busy, try again in a minute" : "did not answer";
    return { ...local, steps: [...local.steps, { label: "ME repositories searched", status: "failed", note }] };
  }
}
