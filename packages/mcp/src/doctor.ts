import type { Fetch } from "@shipyard-me/sdk";

export interface DoctorQuery {
  /** an error message, log line or failed command output */
  error?: string;
  /** a project folder to scan */
  path?: string;
}

export interface Diagnosis {
  /** the rule that matched, when one did */
  rule?: string;
  cause: string;
  fix: string[];
  sources: string[];
  /** false when Doctor found nothing it could back with a source */
  known: boolean;
}

export type Diagnose = (q: DoctorQuery) => Promise<Diagnosis>;

/** Asks the Doctor answer service (POST /diagnose, DOC-07), the same engine the website, CLI and bot use. */
export function doctorApi(baseUrl: string, fetchImpl: Fetch = fetch): Diagnose {
  return async ({ error }) => {
    if (!error) throw new Error("the Doctor API diagnoses error text; pass error");
    const res = await fetchImpl(new URL("/diagnose", baseUrl).toString(), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ error, source: "mcp" }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`Doctor answered ${res.status}`);
    const b = (await res.json()) as Partial<Diagnosis> & { cause?: string };
    return {
      rule: b.rule,
      cause: b.cause ?? "unknown",
      fix: Array.isArray(b.fix) ? b.fix.map(String) : [],
      sources: Array.isArray(b.sources) ? b.sources.map(String) : [],
      known: b.known ?? Boolean(b.cause && b.cause !== "unknown"),
    };
  };
}
