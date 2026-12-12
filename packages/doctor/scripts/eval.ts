// DOC-06 eval: runs the 30-case test set through Doctor and prints the score.
//   pnpm --filter @shipyard-me/doctor eval              local rules engine
//   pnpm --filter @shipyard-me/doctor eval --api <url>  the full Doctor API (POST /diagnose)
//   --json prints the result as JSON; --min <n> sets the pass mark (default 24)
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { diagnoseError } from "../src/engine.ts";

export interface Case {
  id: number;
  expect: string;
  origin: string;
  error: string;
}

export type Verdict = "correct" | "unknown" | "wrong";

export interface EvalResult {
  total: number;
  correct: number;
  unknown: number;
  wrong: number;
  rows: { id: number; expect: string; got: string; verdict: Verdict }[];
}

/** answer: a rule ID, or "unknown" */
export type Answer = (error: string) => Promise<string>;

export const CASES_FILE = fileURLToPath(new URL("../test/cases.json", import.meta.url));

export function loadCases(file = CASES_FILE): Case[] {
  return (JSON.parse(readFileSync(file, "utf8")) as { cases: Case[] }).cases;
}

export const localAnswer: Answer = async (error) => diagnoseError(error).rule ?? "unknown";

/**
 * The API allows each IP 10 requests a minute and answers 429 ("busy") over that or over the free AI
 * budget, so the eval waits and retries instead of failing a case.
 */
export function apiAnswer(baseUrl: string, fetchImpl: typeof fetch = fetch, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms)), retries = 8): Answer {
  return async (error) => {
    let res: Response;
    for (let attempt = 0; ; attempt++) {
      res = await fetchImpl(new URL("/diagnose", baseUrl), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ error, source: "eval" }),
      });
      if (res.status !== 429 || attempt >= retries) break;
      await sleep(15_000);
    }
    if (!res.ok) throw new Error(`Doctor API answered ${res.status}`);
    const b = (await res.json()) as { rule?: string; known?: boolean; cause?: string };
    if (b.rule) return b.rule;
    return b.known === false || !b.cause || b.cause === "unknown" ? "unknown" : "answered";
  };
}

/**
 * Scoring: correct when the answer names the expected rule (or says unknown when no rule should claim it).
 * "unknown" when Doctor declined on a case with a rule: honest, but not a point. Anything else is wrong.
 * For the API, a cited answer without a rule ID ("answered") on an "unknown" case counts as correct:
 * the AI layer is meant to answer those.
 */
export async function evaluate(cases: Case[], answer: Answer): Promise<EvalResult> {
  const rows: EvalResult["rows"] = [];
  for (const c of cases) {
    const got = await answer(c.error);
    const verdict: Verdict =
      got === c.expect || (c.expect === "unknown" && got === "answered") ? "correct" : got === "unknown" ? "unknown" : "wrong";
    rows.push({ id: c.id, expect: c.expect, got, verdict });
  }
  const count = (v: Verdict) => rows.filter((r) => r.verdict === v).length;
  return { total: rows.length, correct: count("correct"), unknown: count("unknown"), wrong: count("wrong"), rows };
}

export function summary(r: EvalResult): string {
  return `${r.correct} of ${r.total} correct, ${r.unknown} answered unknown, ${r.wrong} wrong`;
}

async function main() {
  const { values } = parseArgs({ options: { api: { type: "string" }, json: { type: "boolean", default: false }, min: { type: "string", default: "24" } } });
  const r = await evaluate(loadCases(), values.api ? apiAnswer(values.api) : localAnswer);
  if (values.json) {
    console.log(JSON.stringify({ ...r, summary: summary(r), engine: values.api ? "api" : "rules" }, null, 2));
  } else {
    for (const row of r.rows) {
      if (row.verdict !== "correct") console.log(`  #${row.id}: expected ${row.expect}, got ${row.got} (${row.verdict})`);
    }
    console.log(`Doctor (${values.api ? `API ${values.api}` : "rules only"}): ${summary(r)}`);
  }
  process.exitCode = r.correct >= Number(values.min) ? 0 : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
