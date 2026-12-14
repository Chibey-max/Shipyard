// rules.ts only: the package's engine also reads projects from disk, which a browser bundle cannot carry
import { RULES, SOURCES } from "../../../../packages/doctor/src/rules.ts";
import type { Diagnosis, Finding, ProjectFile } from "../../../../packages/doctor/src/types.ts";

/** As engine.ts: the highest-priority rule that matches the error wins; no match is "unknown". */
function diagnoseError(text: string): Diagnosis {
  const hits = RULES.map((r, i) => ({ r, i, snippet: r.matchError?.(text) ?? null }))
    .filter((h): h is { r: (typeof RULES)[number]; i: number; snippet: string } => h.snippet !== null)
    .sort((a, b) => (b.r.priority ?? 50) - (a.r.priority ?? 50) || a.i - b.i);
  const top = hits[0];
  if (!top) return { known: false, cause: "unknown", fix: [], sources: [], evidence: [], also: [] };
  return { known: true, rule: top.r.id, title: top.r.title, cause: top.r.cause, fix: top.r.fix, sources: top.r.sources, evidence: [{ text: top.snippet }], also: hits.slice(1).map((h) => h.r.id) };
}

/** As engine.ts: every rule's scan over the pasted files. */
function scanFiles(files: ProjectFile[]): Finding[] {
  const out: Finding[] = [];
  for (const r of RULES) {
    const evidence = r.scan?.(files) ?? [];
    if (evidence.length) out.push({ rule: r.id, title: r.title, cause: r.cause, fix: r.fix, sources: r.sources, evidence: evidence.slice(0, 10) });
  }
  return out;
}

/** As answer.ts: a pasted snippet as a project file, named so the rules that read files by type see it. */
function asFile(code: string): ProjectFile {
  const path = /pragma solidity|contract\s+\w+/.test(code) ? "src/Pasted.sol" : /\[dependencies\]|\[package\]/.test(code) ? "Cargo.toml" : /\bfn\s+\w+|use\s+cosmwasm|#\[entry_point\]/.test(code) ? "src/lib.rs" : "src/pasted.ts";
  return { path, text: code };
}

export type Asked =
  | { state: "invalid" }
  | { state: "unknown" }
  | { state: "answered"; diagnosis: Diagnosis; findings: Finding[] };

/** The error first, then the pasted code: what Doctor's rules answer without the chain tools, in the browser. */
function ask(error: string, code: string): Asked {
  const e = (error || "").slice(0, 8000).trim();
  const c = (code || "").slice(0, 32000);
  if (!e && !c.trim()) return { state: "invalid" };
  const d = e ? diagnoseError(e) : null;
  const findings = c.trim() ? scanFiles([asFile(c)]) : [];
  if (d?.known) return { state: "answered", diagnosis: d, findings };
  const f = findings[0];
  if (f) {
    const diagnosis = { known: true, rule: f.rule, title: f.title, cause: f.cause, fix: f.fix, sources: f.sources, evidence: f.evidence, also: findings.slice(1).map((x) => x.rule) } as Diagnosis;
    return { state: "answered", diagnosis, findings };
  }
  return { state: "unknown" };
}

/** Real errors captured on ME, from Doctor's test set, for the example chips. */
const EXAMPLES = [
  { id: 20, expect: "MAINNET_PORT", error: 'GET http://118.175.0.247:1317/cosmos/bank/v1beta1/balances/me1penezqay9fp9fl2y2we02za79jvz97lynscn6y -> {"code":3,"message":"invalid address: invalid Bech32 prefix; expected gc, got me","details":[]}' },
  { id: 18, expect: "DECIMALS", error: "spendable balance 500000000umec is smaller than 1000000000000000000umec: insufficient funds" },
  { id: 4, expect: "DID_NOT_FOUND", error: 'GET https://beta-hub-1317.explorer-testnet.me/metaearth/did/did?address=me1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqsdk92 -> HTTP 500 {"code":2,"message":"codespace did code 111: DID not found","details":[]}' },
  { id: 27, expect: "SOLIDITY_ME_ID", error: "My Solidity contract calls the identity precompile to read the caller's kyc level and every call reverts with no data" },
  { id: 29, expect: "unknown", error: "account sequence mismatch, expected 12, got 11: incorrect account sequence" },
];

type ConsultRequest = { mode: "error" | "tx" | "code"; error?: string; tx?: string; code?: string };

/**
 * Doctor's answer from POST /api/diagnose, the same Doctor API as the CLI, the MCP tool and the bot (DOC-07).
 * Rejects when the API cannot be reached, so the page can fall back to the rules in the browser and say so.
 */
async function consult(req: ConsultRequest): Promise<unknown> {
  const res = await fetch("/api/diagnose", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(req), signal: AbortSignal.timeout(50_000) });
  if (res.status === 429) return { state: "busy" };
  if (!res.ok && res.status !== 400) throw new Error(`Doctor API answered ${res.status}`);
  const body = (await res.json()) as { state?: string };
  if (!body?.state) throw new Error("Doctor API sent no state");
  return body;
}

/** The Doctor API's index: how many files of ME's code and docs it searches, and when it was rebuilt. */
async function health(): Promise<unknown> {
  const res = await fetch("/api/doctor", { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

/** Everything the Doctor page reads from Doctor: the rules, their sources, the API and the browser-side fallback. */
export const DOCTOR = { RULES, SOURCES, diagnoseError, scanFiles, ask, consult, health, EXAMPLES };
