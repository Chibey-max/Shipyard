// shipyard doctor (CLI-06): the same answer as the website. Rules run offline first; errors no rule
// knows go to the Doctor API, which searches ME's code and docs and gives a cited answer.
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { ChainTools, DEFAULT_DOCTOR_URL, RULES, askDoctor, doctorApi, scanProject, type DiagnoseRequest, type DiagnoseResponse, type Finding } from "@shipyard-me/doctor";
import { CliError, type Context } from "../context.ts";
import type { Output } from "../output.ts";
import { style, type Style } from "../style.ts";

export interface DoctorOptions {
  error?: string;
  tx?: string;
  /** rules only: never call the Doctor API */
  offline?: boolean;
}

const MARK = { done: "✓", skipped: "-", failed: "✗" } as const;

function renderAnswer(r: DiagnoseResponse, s: Style): string {
  switch (r.state) {
    case "invalid":
      return `${s.red("Doctor:")} ${r.message}`;
    case "busy":
      return `${s.yellow("Doctor is busy:")} its free AI budget is used up for now. Try again in a minute.`;
    case "tx_not_found":
      return `${s.yellow("Not found:")} no transaction ${r.input} on ME testnet. Check the hash and the network.`;
    case "tx_ok":
      return [s.green("The transaction succeeded (code 0)."), ...r.facts.map((f) => `  ${f.label.padEnd(8)} ${f.value}`), `  Explorer ${r.explorer}`].join("\n");
    default:
  }
  const lines: string[] = [];
  if (r.state === "answered") {
    const d = r.diagnosis;
    lines.push(`${s.bold("Doctor:")} ${d.title ?? "Diagnosis"}${d.rule ? s.dim(` [${d.rule}]`) : ""}`);
    lines.push(`${s.bold("Cause")}  ${d.cause}`);
    lines.push(s.bold("Fix"));
    d.fix.forEach((f, i) => lines.push(`  ${i + 1}. ${f}`));
    if (d.evidence.length) lines.push(`${s.bold("Evidence")}  ${d.evidence.slice(0, 3).map((e) => (e.file ? `${e.file}${e.line ? `:${e.line}` : ""} ${e.text}` : e.text)).join(" | ")}`);
    if (d.sources.length) lines.push(s.bold("Sources"), ...d.sources.map((u) => `  ${s.cyan(u)}`));
  } else {
    lines.push(`${s.yellow("Doctor is not sure.")} No rule or ME source backs an answer, so it will not guess.`);
    lines.push("  Ask in ME's developer chat with the full error, or run shipyard doctor in your project folder.");
  }
  if (r.facts.length) lines.push(s.dim(`Chain  ${r.facts.map((f) => `${f.label} ${f.value}`).join(" · ")}`));
  if (r.steps.length) lines.push(s.dim(`Checked  ${r.steps.map((st) => `${MARK[st.status]} ${st.label}${st.note ? ` (${st.note})` : ""}`).join(" · ")}`));
  return lines.join("\n");
}

function renderFindings(path: string, findings: Finding[], s: Style): string {
  if (!findings.length) return `${s.green("No ME traps found")} in ${path} (${RULES.length} rules checked).`;
  const lines = [`${s.yellow(`${findings.length} ME trap${findings.length === 1 ? "" : "s"} found`)} in ${path}`];
  for (const f of findings) {
    lines.push("", `${s.bold(f.title)} ${s.dim(`[${f.rule}]`)}`, `  ${f.cause}`);
    for (const e of f.evidence.slice(0, 5)) lines.push(s.dim(`  ${e.file ?? ""}${e.line ? `:${e.line}` : ""}  ${e.text}`));
    f.fix.forEach((x, i) => lines.push(`  ${i + 1}. ${x}`));
    if (f.sources[0]) lines.push(`  ${s.cyan(f.sources[0])}`);
  }
  return lines.join("\n");
}

/**
 * shipyard doctor                 scan this project for ME traps
 * shipyard doctor <folder>        scan that project
 * shipyard doctor "<error>"       diagnose an error message
 * shipyard doctor --tx <hash>     read a transaction and diagnose why it failed
 */
export async function doctor(ctx: Context, arg: string | undefined, opts: DoctorOptions = {}, s: Style = style(false)): Promise<Output> {
  const folder = !opts.error && !opts.tx && (arg === undefined || (existsSync(resolve(ctx.cwd, arg)) && statSync(resolve(ctx.cwd, arg)).isDirectory()));
  if (folder) {
    const path = resolve(ctx.cwd, arg ?? ".");
    const findings = scanProject(path);
    return { json: { path, findings }, text: renderFindings(path, findings, s), ok: findings.length === 0 };
  }

  const req: DiagnoseRequest = opts.tx ? { mode: "tx", tx: opts.tx, source: "cli" } : { mode: "error", error: opts.error ?? arg, source: "cli" };
  if (req.mode === "error" && !req.error?.trim()) throw new CliError("give an error message, a transaction hash or a project folder", "INPUT", 'shipyard doctor "<error text>"');
  const url = ctx.env.SHIPYARD_DOCTOR_URL || DEFAULT_DOCTOR_URL;
  const api = opts.offline ? undefined : doctorApi(url, ctx.fetch, 70_000);
  const tools = new ChainTools({ net: ctx.net, fetch: ctx.fetch });
  const r = await askDoctor(req, {
    tools,
    api: api
      ? async (q) => {
          ctx.log("Asking the Doctor API (the first call can take up to a minute while it wakes)...");
          return api(q);
        }
      : undefined,
  });
  const known = r.state === "answered" || r.state === "tx_ok";
  return { json: r, text: renderAnswer(r, s), ok: known };
}
