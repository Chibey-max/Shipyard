import { RULES } from "./rules.ts";
import { readProject } from "./project.ts";
import type { Diagnosis, Finding, ProjectFile, Rule } from "./types.ts";

const UNKNOWN: Diagnosis = {
  known: false,
  cause: "unknown",
  fix: [],
  sources: [],
  evidence: [],
  also: [],
};

/** Matches an error message against the rules. The highest-priority match wins; no match is "unknown". */
export function diagnoseError(text: string, rules: Rule[] = RULES): Diagnosis {
  const hits = rules
    .map((r, i) => ({ r, i, snippet: r.matchError?.(text) ?? null }))
    .filter((h): h is { r: Rule; i: number; snippet: string } => h.snippet !== null)
    .sort((a, b) => (b.r.priority ?? 50) - (a.r.priority ?? 50) || a.i - b.i);
  const top = hits[0];
  if (!top) return { ...UNKNOWN };
  return {
    known: true,
    rule: top.r.id,
    title: top.r.title,
    cause: top.r.cause,
    fix: top.r.fix,
    sources: top.r.sources,
    evidence: [{ text: top.snippet }],
    also: hits.slice(1).map((h) => h.r.id),
  };
}

/** Runs every rule's scan over the project's files. */
export function scanFiles(files: ProjectFile[], rules: Rule[] = RULES): Finding[] {
  const out: Finding[] = [];
  for (const r of rules) {
    const evidence = r.scan?.(files) ?? [];
    if (evidence.length) out.push({ rule: r.id, title: r.title, cause: r.cause, fix: r.fix, sources: r.sources, evidence: evidence.slice(0, 10) });
  }
  return out;
}

export function scanProject(root: string, rules: Rule[] = RULES): Finding[] {
  return scanFiles(readProject(root), rules);
}

/** Error first, then the project: what shipyard doctor and the MCP doctor tool answer. */
export function diagnose(q: { error?: string; path?: string }): Diagnosis & { findings: Finding[] } {
  const findings = q.path ? scanProject(q.path) : [];
  if (q.error) {
    const d = diagnoseError(q.error);
    if (d.known || !findings.length) return { ...d, findings };
  }
  const f = findings[0];
  if (!f) return { ...UNKNOWN, findings };
  return { known: true, rule: f.rule, title: f.title, cause: f.cause, fix: f.fix, sources: f.sources, evidence: f.evidence, also: findings.slice(1).map((x) => x.rule), findings };
}
