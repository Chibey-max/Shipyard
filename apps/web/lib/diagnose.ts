import { ChainTools, DEFAULT_DOCTOR_URL, diagnoseError, scanFiles, type Diagnosis, type Finding } from "@shipyard-me/doctor";
import { TESTNET } from "@shipyard-me/sdk";

/** What every Doctor surface sends: an error, a transaction hash, or code with its error. */
export type DiagnoseRequest = { mode: "error" | "tx" | "code"; error?: string; tx?: string; code?: string };

export type Fact = { label: string; value: string };
export type Step = { label: string; status: "done" | "skipped" | "failed"; note?: string };

export type DiagnoseResponse =
  | { state: "answered"; diagnosis: Diagnosis; findings: Finding[]; facts: Fact[]; steps: Step[]; input: string; via: "rules" | "api" }
  | { state: "unknown"; facts: Fact[]; steps: Step[]; input: string; via: "rules" | "api" }
  | { state: "tx_ok"; facts: Fact[]; steps: Step[]; input: string; explorer: string }
  | { state: "tx_not_found"; input: string }
  | { state: "invalid"; message: string }
  | { state: "busy" };

const withUa: typeof fetch = (url, init) => fetch(url, { ...init, headers: { ...(init?.headers as Record<string, string>), "user-agent": "me-testnet-client" }, cache: "no-store" });
const tools = new ChainTools({ net: TESTNET, fetch: withUa });

const MAX = 8_000;
const fmt = new Intl.NumberFormat("en-US");

/** Live facts read from ME testnet for this answer. Missing reads are left out, never guessed. */
async function chainFacts(): Promise<{ facts: Fact[]; ok: boolean }> {
  try {
    // RPC /status is one small, fast read: chain ID and the latest block together.
    const res = await fetch(`${TESTNET.rpc}/status`, { headers: { "user-agent": "me-testnet-client" }, signal: AbortSignal.timeout(6_000), cache: "no-store" });
    const b = (await res.json()) as { result?: { node_info?: { network?: string }; sync_info?: { latest_block_height?: string } } };
    const network = b.result?.node_info?.network;
    const height = Number(b.result?.sync_info?.latest_block_height);
    if (!network || !Number.isFinite(height)) throw new Error("no status");
    return { ok: true, facts: [{ label: "Chain", value: network }, { label: "Latest block", value: fmt.format(height) }] };
  } catch {
    return { ok: false, facts: [] };
  }
}

/** A pasted snippet as a project file, named so the rules that read files by type see it. */
function asFile(code: string) {
  const path = /pragma solidity|contract\s+\w+/.test(code)
    ? "src/Pasted.sol"
    : /\[dependencies\]|\[package\]/.test(code)
      ? "Cargo.toml"
      : /\bfn\s+\w+|use\s+cosmwasm|#\[entry_point\]/.test(code)
        ? "src/lib.rs"
        : "src/pasted.ts";
  return { path, text: code };
}

/** Doctor's rules layer, with the chain tools for transaction hashes. */
export async function diagnoseLocally(req: DiagnoseRequest): Promise<DiagnoseResponse> {
  const steps: Step[] = [];

  if (req.mode === "tx") {
    const hash = (req.tx ?? "").trim().replace(/^0x/i, "");
    if (!/^[0-9a-fA-F]{64}$/.test(hash)) return { state: "invalid", message: "A transaction hash is 64 hex characters, with or without 0x." };
    let t;
    try {
      t = await tools.txLookup(hash);
    } catch (e) {
      if (e instanceof Error && /not found/i.test(e.message)) return { state: "tx_not_found", input: hash.toUpperCase() };
      throw e;
    }
    steps.push({ label: "Transaction read from ME testnet", status: "done" });
    const facts: Fact[] = [
      { label: "Block", value: fmt.format(t.height) },
      { label: "Result", value: t.ok ? "success (code 0)" : `failed: ${t.codespace || "sdk"} code ${t.code}` },
      { label: "Gas", value: `${fmt.format(t.gasUsed)} used of ${fmt.format(t.gasWanted)}` },
    ];
    if (t.ok) return { state: "tx_ok", facts, steps, input: t.hash, explorer: t.explorer };
    const d = diagnoseError(`${t.rawLog} codespace: ${t.codespace}, code: ${t.code}`);
    steps.push({ label: "Rules checked", status: "done", note: d.known ? `matched ${d.rule}` : "no rule matched" });
    steps.push({ label: "ME repositories searched", status: "skipped", note: "with the Doctor API" });
    return d.known ? { state: "answered", diagnosis: d, findings: [], facts, steps, input: t.rawLog, via: "rules" } : { state: "unknown", facts, steps, input: t.rawLog, via: "rules" };
  }

  const error = (req.error ?? "").slice(0, MAX).trim();
  const code = (req.code ?? "").slice(0, MAX * 4);
  if (!error && !code.trim()) return { state: "invalid", message: req.mode === "code" ? "Paste some code, an error, or both." : "Paste an error message first." };

  const d = error ? diagnoseError(error) : null;
  const findings = req.mode === "code" && code.trim() ? scanFiles([asFile(code)]) : [];
  steps.push({ label: "Rules checked", status: "done", note: d?.known ? `matched ${d.rule}` : findings.length ? `${findings.length} found in the code` : "no rule matched" });
  const chain = await chainFacts();
  steps.push({ label: "ME testnet read", status: chain.ok ? "done" : "failed", note: chain.ok ? undefined : "did not answer in time" });
  steps.push({ label: "ME repositories searched", status: "skipped", note: "with the Doctor API" });

  const input = error || code.slice(0, 400);
  if (d?.known) return { state: "answered", diagnosis: d, findings, facts: chain.facts, steps, input, via: "rules" };
  const f = findings[0];
  if (f) {
    const diagnosis: Diagnosis = { known: true, rule: f.rule, title: f.title, cause: f.cause, fix: f.fix, sources: f.sources, evidence: f.evidence, also: findings.slice(1).map((x) => x.rule) };
    return { state: "answered", diagnosis, findings, facts: chain.facts, steps, input, via: "rules" };
  }
  return { state: "unknown", facts: chain.facts, steps, input, via: "rules" };
}

/** The hosted Doctor API, the one `shipyard doctor` and the MCP tool use. DOCTOR_API_URL overrides it. */
export const DOCTOR_URL = process.env.DOCTOR_API_URL || DEFAULT_DOCTOR_URL;

/**
 * The website's Doctor: the Doctor API (DOC-07), so the page, the CLI, the MCP tool and the bot give the same
 * answer. If the API cannot be reached, the same rules engine answers here with the chain tools.
 */
export async function diagnose(req: DiagnoseRequest): Promise<DiagnoseResponse> {
  try {
    const res = await fetch(new URL("/diagnose", DOCTOR_URL), { method: "POST", headers: { "content-type": "application/json", "user-agent": "shipyard-web" }, body: JSON.stringify({ ...req, source: "web" }), signal: AbortSignal.timeout(45_000), cache: "no-store" });
    if (res.status === 429) return { state: "busy" };
    if (res.ok || res.status === 400) return (await res.json()) as DiagnoseResponse;
  } catch {
    // the API is asleep or unreachable: the rules below still answer
  }
  return diagnoseLocally(req);
}
