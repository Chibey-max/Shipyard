// Eval for Doctor's AI layer (DOC-04): errors no rule covers, scored on whether Doctor answers the
// ones ME's code explains (right cause, a usable fix, a real source) and declines the ones it does not.
//   pnpm --filter @shipyard-me/doctor-api eval-ai --retrieval      search only, no AI key needed
//   pnpm --filter @shipyard-me/doctor-api eval-ai --api <url>      a running Doctor API
//   GROQ_API_KEY=... pnpm --filter @shipyard-me/doctor-api eval-ai  this checkout, with its local index
// Options: --only <id,id>, --json, --min <percent> (exit 1 below it, default 80), --gap <seconds>
// between local cases (default 20).
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { diagnoseRules, type FlatAnswer } from "@shipyard-me/doctor";

export interface AiCase {
  id: string;
  expect: "answer" | "decline";
  error: string;
  /** every group must have at least one word in the cause or fix (case-insensitive) */
  keywords?: string[][];
  /** a cited source URL must match this pattern */
  cite?: string;
}

export interface Graded {
  id: string;
  expect: AiCase["expect"];
  pass: boolean;
  /** what Doctor did: answered, declined, busy, or the reason it failed the case */
  got: string;
  missing?: string[];
}

export const CASES_FILE = fileURLToPath(new URL("../eval/ai-cases.json", import.meta.url));

export function loadAiCases(file = CASES_FILE): AiCase[] {
  return (JSON.parse(readFileSync(file, "utf8")) as { cases: AiCase[] }).cases;
}

/** Grades one flattened answer against its case. */
export function grade(c: AiCase, a: (Partial<FlatAnswer> & { state?: string }) | null): Graded {
  if (!a || a.state === "busy") return { id: c.id, expect: c.expect, pass: false, got: "busy" };
  const known = a.known === true && !!a.cause && a.cause !== "unknown";
  if (c.expect === "decline") return { id: c.id, expect: c.expect, pass: !known, got: known ? `answered: ${a.cause}` : "declined" };
  if (!known) return { id: c.id, expect: c.expect, pass: false, got: "declined" };
  const text = `${a.cause}\n${(a.fix ?? []).join("\n")}`.toLowerCase();
  const missing = (c.keywords ?? []).filter((g) => !g.some((w) => text.includes(w.toLowerCase()))).map((g) => g.join("|"));
  // a rule answer is Doctor's own verified fix and cites ME's docs, so only the AI layer's sources are checked
  const cited = !c.cite || !!a.rule || (a.sources ?? []).some((s) => new RegExp(c.cite!, "i").test(s));
  const pass = !missing.length && cited;
  return { id: c.id, expect: c.expect, pass, got: pass ? `answered${a.rule ? ` (rule ${a.rule})` : ""}` : !cited ? `answered without a ${c.cite} source: ${(a.sources ?? []).join(" ")}` : "answered, missing words", missing: missing.length ? missing : undefined };
}

export type Ask = (c: AiCase) => Promise<(Partial<FlatAnswer> & { state?: string }) | null>;

export function apiAsk(baseUrl: string, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))): Ask {
  return async (c) => {
    for (let attempt = 0; attempt < 8; attempt++) {
      const res = await fetch(new URL("/diagnose", baseUrl), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ error: c.error, source: "eval" }),
      });
      if (res.status === 429) {
        await sleep(15_000);
        continue;
      }
      return (await res.json()) as Partial<FlatAnswer> & { state?: string };
    }
    return null;
  };
}

/** Rules first, then: does search find a passage from the expected source, and is it strong enough to ask the AI? */
async function retrievalReport(cases: AiCase[]): Promise<void> {
  const { Store } = await import("../src/store.ts");
  const { retrieve } = await import("../src/search.ts");
  const store = new Store(fileURLToPath(new URL("../data/index.sqlite", import.meta.url)), { readOnly: true });
  let ok = 0;
  for (const c of cases) {
    const rules = await diagnoseRules({ error: c.error });
    if (rules.state === "answered") {
      console.log(`${c.id.padEnd(16)} rule ${rules.diagnosis.rule}`);
      if (c.expect === "answer") ok++;
      continue;
    }
    const r = retrieve(store, c.error);
    const found = c.cite ? r.hits.findIndex((h) => new RegExp(c.cite!, "i").test(h.url)) : -1;
    const good = c.expect === "answer" ? r.strong && found !== -1 : true;
    if (good) ok++;
    console.log(`${c.id.padEnd(16)} ${good ? "ok  " : "MISS"} strong=${r.strong} ${found === -1 ? "-" : `S${found + 1}`} ${r.hits.slice(0, 3).map((h) => h.url.replace("https://github.com/", "")).join("  ")}`);
  }
  console.log(`\nretrieval: ${ok} of ${cases.length} cases have the right passage (or a rule)`);
}

async function localAsk(keys: string[], gapMs: number): Promise<Ask> {
  const { Store } = await import("../src/store.ts");
  const { Budget, FREE_TIER } = await import("../src/limits.ts");
  const { groqChat } = await import("../src/groq.ts");
  const { answer } = await import("../src/answer.ts");
  const { ChainTools } = await import("@shipyard-me/doctor");
  const { TESTNET } = await import("@shipyard-me/sdk");
  const index = new Store(fileURLToPath(new URL("../data/index.sqlite", import.meta.url)), { readOnly: true });
  const withUa: typeof fetch = (url, init) => fetch(url, { ...init, headers: { ...(init?.headers as Record<string, string>), "user-agent": "shipyard-doctor-eval" } });
  // a fresh cache each run, so every case really asks the model
  Object.assign(index, { cached: () => null, cache: () => undefined });
  // no daily budget here: the eval measures answers, and Groq itself still enforces its limits
  const deps = { store: index, budget: new Budget({ ...FREE_TIER, perDay: 1e9, tokensPerDay: 1e12, perMinute: 1e9 }), chat: groqChat(keys), tools: new ChainTools({ net: TESTNET, fetch: withUa }) };
  return async (c) => {
    const r = await answer({ error: c.error }, deps);
    // Groq's free tier gives each model about 8,000 tokens a minute; space the cases so each is
    // answered by the best model, which is what the eval measures
    await new Promise((res) => setTimeout(res, gapMs));
    return r.body as Partial<FlatAnswer> & { state?: string };
  };
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { api: { type: "string" }, retrieval: { type: "boolean" }, only: { type: "string" }, json: { type: "boolean" }, min: { type: "string", default: "80" }, gap: { type: "string", default: "20" } } });
  let cases = loadAiCases();
  if (values.only) cases = cases.filter((c) => values.only!.split(",").includes(c.id));
  if (values.retrieval) return retrievalReport(cases);
  const { groqKeys } = await import("../src/groq.ts");
  const keys = groqKeys(process.env);
  if (!values.api && !keys.length) throw new Error("pass --api <url>, --retrieval, or set GROQ_API_KEY");
  const ask = values.api ? apiAsk(values.api) : await localAsk(keys, Number(values.gap) * 1_000);
  const rows: Graded[] = [];
  for (const c of cases) {
    const g = grade(c, await ask(c));
    rows.push(g);
    if (!values.json) console.log(`${g.pass ? "pass" : "FAIL"} ${c.id.padEnd(16)} ${g.got}${g.missing ? ` (missing ${g.missing.join(", ")})` : ""}`);
  }
  const passed = rows.filter((r) => r.pass).length;
  const pct = Math.round((passed / rows.length) * 100);
  if (values.json) console.log(JSON.stringify({ passed, total: rows.length, rows }, null, 2));
  else console.log(`\n${passed} of ${rows.length} passed (${pct}%): ${rows.filter((r) => r.expect === "answer" && r.pass).length} answered right, ${rows.filter((r) => r.expect === "decline" && r.pass).length} declined right`);
  if (pct < Number(values.min)) process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
