// The Doctor answer every surface shares: the website, the Doctor API (DOC-07), the CLI and the bot.
// This file is the rules layer (DOC-01) plus the chain tools for transaction hashes (DOC-03). The
// Doctor API adds search over ME's repos and a cited AI answer (DOC-02, DOC-04) when no rule matches.
import { diagnoseError, scanFiles } from "./engine.ts";
import type { ChainTools } from "./chain.ts";
import type { Diagnosis, Finding } from "./types.ts";

/** What every Doctor surface sends: an error, a transaction hash, or code with its error. */
export interface DiagnoseRequest {
  /** default "error" */
  mode?: "error" | "tx" | "code";
  error?: string;
  tx?: string;
  code?: string;
  /** who asked: web, cli, mcp, bot, eval */
  source?: string;
}

export interface Fact {
  label: string;
  value: string;
}

export interface Step {
  label: string;
  status: "done" | "skipped" | "failed";
  note?: string;
}

/** "rules": a Doctor rule matched. "api": search over ME's repos plus a cited AI answer. */
export type Via = "rules" | "api";

export type DiagnoseResponse =
  | { state: "answered"; diagnosis: Diagnosis; findings: Finding[]; facts: Fact[]; steps: Step[]; input: string; via: Via }
  | { state: "unknown"; facts: Fact[]; steps: Step[]; input: string; via: Via }
  | { state: "tx_ok"; facts: Fact[]; steps: Step[]; input: string; explorer: string }
  | { state: "tx_not_found"; input: string }
  | { state: "invalid"; message: string }
  | { state: "busy" };

/** The flat fields older clients read (shipyard-mcp 0.1.x, the eval script). The API sends them too. */
export interface FlatAnswer {
  known: boolean;
  rule?: string;
  cause: string;
  fix: string[];
  sources: string[];
}

export function flatten(r: DiagnoseResponse): FlatAnswer {
  if (r.state === "answered") {
    const d = r.diagnosis;
    return { known: true, rule: d.rule, cause: d.cause, fix: d.fix, sources: d.sources };
  }
  if (r.state === "tx_ok") return { known: true, cause: "The transaction succeeded (code 0).", fix: [], sources: [r.explorer] };
  return { known: false, cause: "unknown", fix: [], sources: [] };
}

export const MAX_INPUT = 8_000;
const fmt = new Intl.NumberFormat("en-US");

/** A pasted snippet as a project file, named so the rules that read files by type see it. */
export function asFile(code: string) {
  const path = /pragma solidity|contract\s+\w+/.test(code)
    ? "src/Pasted.sol"
    : /\[dependencies\]|\[package\]/.test(code)
      ? "Cargo.toml"
      : /\bfn\s+\w+|use\s+cosmwasm|#\[entry_point\]/.test(code)
        ? "src/lib.rs"
        : "src/pasted.ts";
  return { path, text: code };
}

export interface RulesOptions {
  /** reads transactions and chain facts; leave out to skip live reads */
  tools?: ChainTools;
}

/** Live facts for an answer. Missing reads are left out, never guessed. */
async function chainFacts(tools?: ChainTools): Promise<{ facts: Fact[]; ok: boolean }> {
  if (!tools) return { ok: false, facts: [] };
  try {
    const n = await tools.nodeInfo();
    return { ok: true, facts: [{ label: "Chain", value: n.network }, { label: "Latest block", value: fmt.format(n.latestHeight) }] };
  } catch {
    return { ok: false, facts: [] };
  }
}

/** Doctor's rules layer, with the chain tools for transaction hashes. */
export async function diagnoseRules(req: DiagnoseRequest, opts: RulesOptions = {}): Promise<DiagnoseResponse> {
  const steps: Step[] = [];
  // a bare transaction hash pasted as the "error" is a request to read that transaction
  const pastedHash = (req.mode ?? "error") === "error" && !req.tx && !req.code?.trim() && /^\s*(0x)?[0-9a-fA-F]{64}\s*$/.test(req.error ?? "");
  const mode = pastedHash ? "tx" : (req.mode ?? (req.tx && !req.error ? "tx" : req.code && !req.error ? "code" : "error"));

  if (mode === "tx") {
    const hash = (pastedHash ? req.error! : (req.tx ?? "")).trim().replace(/^0x/i, "");
    if (!/^[0-9a-fA-F]{64}$/.test(hash)) return { state: "invalid", message: "A transaction hash is 64 hex characters, with or without 0x." };
    if (!opts.tools) return { state: "invalid", message: "Reading a transaction needs the chain tools." };
    let t;
    try {
      t = await opts.tools.txLookup(hash);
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
    const input = `${t.rawLog} codespace: ${t.codespace}, code: ${t.code}`;
    const d = diagnoseError(input);
    steps.push({ label: "Rules checked", status: "done", note: d.known ? `matched ${d.rule}` : "no rule matched" });
    return d.known ? { state: "answered", diagnosis: d, findings: [], facts, steps, input, via: "rules" } : { state: "unknown", facts, steps, input, via: "rules" };
  }

  const error = (req.error ?? "").slice(0, MAX_INPUT).trim();
  const code = (req.code ?? "").slice(0, MAX_INPUT * 4);
  if (!error && !code.trim()) return { state: "invalid", message: mode === "code" ? "Paste some code, an error, or both." : "Paste an error message first." };

  const d = error ? diagnoseError(error) : null;
  const findings = code.trim() ? scanFiles([asFile(code)]) : [];
  steps.push({ label: "Rules checked", status: "done", note: d?.known ? `matched ${d.rule}` : findings.length ? `${findings.length} found in the code` : "no rule matched" });
  const chain = await chainFacts(opts.tools);
  if (opts.tools) steps.push({ label: "ME testnet read", status: chain.ok ? "done" : "failed", note: chain.ok ? undefined : "did not answer in time" });

  const input = error || code.slice(0, 400);
  if (d?.known) return { state: "answered", diagnosis: d, findings, facts: chain.facts, steps, input, via: "rules" };
  const f = findings[0];
  if (f) {
    const diagnosis: Diagnosis = { known: true, rule: f.rule, title: f.title, cause: f.cause, fix: f.fix, sources: f.sources, evidence: f.evidence, also: findings.slice(1).map((x) => x.rule) };
    return { state: "answered", diagnosis, findings, facts: chain.facts, steps, input, via: "rules" };
  }
  return { state: "unknown", facts: chain.facts, steps, input, via: "rules" };
}
