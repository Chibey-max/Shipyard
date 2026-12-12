/**
 * ATT-04: logs hold addresses and transaction hashes only. No IPs, DIDs, signatures or bodies.
 * Unknown fields are dropped, not redacted, so nothing personal can slip in by accident.
 */
const ALLOWED = new Set(["address", "subject", "txHash", "signer", "status", "code", "level", "route", "ms"]);

export type LogFields = Partial<Record<string, string | number | boolean | undefined>>;
export type LogSink = (line: string) => void;

export function createLogger(sink: LogSink = (l) => console.log(l)) {
  return (event: string, fields: LogFields = {}) => {
    const safe: Record<string, unknown> = { t: new Date().toISOString(), event };
    for (const [k, v] of Object.entries(fields)) {
      if (ALLOWED.has(k) && v !== undefined) safe[k] = v;
    }
    sink(JSON.stringify(safe));
  };
}

export type Logger = ReturnType<typeof createLogger>;
