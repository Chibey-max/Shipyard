// Doctor's full answer (DOC-04): rules first; if no rule matches, search ME's repos, read the live
// chain, and ask Groq for a diagnosis that may only use those sources and must cite them. When the
// sources are thin or the model cannot back an answer, Doctor says it is not sure.
import { diagnoseRules, flatten, type ChainTools, type DiagnoseRequest, type DiagnoseResponse, type Diagnosis, type Fact, type FlatAnswer, type Step } from "@shipyard-me/doctor";
import { GroqLimitError, type Chat, type ChatMessage } from "./groq.ts";
import { fingerprint, type Budget } from "./limits.ts";
import { retrieve, type Retrieval } from "./search.ts";
import type { Store } from "./store.ts";

export interface DoctorDeps {
  store: Store;
  budget: Budget;
  /** Groq; leave out to answer from rules and search only */
  chat?: Chat;
  tools?: ChainTools;
  /** how long an AI answer is reused for the same error (default 7 days) */
  cacheMs?: number;
}

export type ApiAnswer = DiagnoseResponse & Partial<FlatAnswer>;

export interface Result {
  status: number;
  body: ApiAnswer;
}

const SYSTEM = `You are Shipyard Doctor, a diagnostician for developers building on ME Network (MetaEarth): a Cosmos SDK chain with CosmWasm and an Ethermint EVM, testnet chain ID mechain_400-1, EVM chain ID 400, coin MEC with 8 decimals (1 MEC = 100000000 umec).
Answer ONLY from the numbered SOURCES and the CHAIN FACTS you are given. Do not use outside knowledge about other chains.
If the sources do not clearly explain this exact error, answer known=false. A wrong answer is worse than "not sure".
Reply with one JSON object and nothing else:
{"known": boolean, "cause": "one or two plain sentences", "fix": ["short imperative steps"], "sources": ["S1", "S3"], "evidence": "the exact line from a source that shows the cause"}
Cite every source you used by its S number. Keep fix steps concrete: commands, values, file names.
Use only URLs, endpoints, command names and flags that appear in the SOURCES or in this list of ME testnet facts. Never invent one:
- Hub REST https://beta-hub-1317.explorer-testnet.me, RPC https://beta-hub-26657.explorer-testnet.me, EVM JSON-RPC https://beta-hub-8545.explorer-testnet.me
- Explorer https://www.explorer-testnet.me, faucet https://www.mec.me/en-US/faucet
- ME Hub's own CLI binary is med (for example med query account <address>)`;

/** Hosts an answer may link to besides its cited sources. */
const ALLOWED_URL = /^https:\/\/(beta-hub-(1317|26657|8545)\.explorer-testnet\.me|www\.explorer-testnet\.me|www\.mec\.me|docs\.mec\.me|github\.com\/(openmetaearth|Chibey-max)\/)/;
const SHIPYARD_COMMANDS = new Set(["meid", "balance", "tx", "convert", "compile", "test", "deploy", "attest", "doctor", "config", "help"]);

/**
 * A fix step is dropped when it names a shipyard subcommand that does not exist, uses shipyard tx to
 * send anything (it only reads), or links a URL that is neither an ME endpoint nor in the cited text.
 * Prompt rules alone did not stop the model inventing these on ME testnet (Dec 11).
 */
export function groundedStep(step: string, sourceText: string): boolean {
  for (const m of step.matchAll(/\bshipyard\s+([a-z][a-z-]*)(?:\s+([a-z]+))?/g)) {
    if (!SHIPYARD_COMMANDS.has(m[1]!)) return false;
    if (m[1] === "tx" && m[2] && /^(call|send|sign|broadcast|submit|exec|execute)$/.test(m[2])) return false;
  }
  for (const m of step.matchAll(/https?:\/\/[^\s)`'"<>]+/g)) {
    const url = m[0].replace(/[.,;:]+$/, "");
    if (!ALLOWED_URL.test(url) && !sourceText.includes(url)) return false;
  }
  return true;
}

function parseJson(s: string): Record<string, unknown> | null {
  const a = s.indexOf("{");
  const b = s.lastIndexOf("}");
  if (a === -1 || b <= a) return null;
  try {
    return JSON.parse(s.slice(a, b + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Reads the chain for what the error names: a transaction hash or an address. */
async function probe(text: string, tools?: ChainTools): Promise<Fact[]> {
  if (!tools) return [];
  const facts: Fact[] = [];
  const hash = /\b(?:0x)?([0-9A-Fa-f]{64})\b/.exec(text)?.[1];
  const addr = /\b(me1[02-9ac-hj-np-z]{38}|0x[0-9a-fA-F]{40})\b/.exec(text)?.[1];
  await Promise.all([
    hash &&
      tools
        .txLookup(hash)
        .then((t) => facts.push({ label: `Transaction ${hash.slice(0, 8)}`, value: t.ok ? "succeeded" : `failed: ${t.codespace || "sdk"} code ${t.code}: ${t.rawLog.slice(0, 160)}` }))
        .catch(() => facts.push({ label: `Transaction ${hash.slice(0, 8)}`, value: "not found on ME testnet" })),
    addr &&
      tools
        .meIdLookup(addr)
        .then((m) => facts.push({ label: `ME ID of ${addr.slice(0, 10)}`, value: m.status === "none" ? "none" : `level ${m.level}, ${m.status}` }))
        .catch(() => undefined),
  ]);
  return facts;
}

function prompt(input: string, code: string | undefined, r: Retrieval, facts: Fact[]): ChatMessage[] {
  let budget = 14_000; // characters of sources, about 4,000 tokens, to stay under Groq's per-minute token limit
  const sources: string[] = [];
  r.hits.forEach((h, i) => {
    if (budget < 200) return;
    const text = h.text.slice(0, Math.min(1_800, budget));
    budget -= text.length;
    sources.push(`[S${i + 1}] ${h.source}: ${h.url}\n${text}`);
  });
  const user = [
    `ERROR:\n${input.slice(0, 2_000)}`,
    code ? `CODE:\n${code.slice(0, 2_000)}` : "",
    `CHAIN FACTS (ME testnet, read just now):\n${facts.map((f) => `- ${f.label}: ${f.value}`).join("\n") || "- none"}`,
    `SOURCES:\n${sources.join("\n\n")}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return [
    { role: "system", content: SYSTEM },
    { role: "user", content: user },
  ];
}

function withFlat(r: DiagnoseResponse): ApiAnswer {
  return r.state === "answered" || r.state === "unknown" || r.state === "tx_ok" ? { ...r, ...flatten(r) } : r;
}

export async function answer(req: DiagnoseRequest, deps: DoctorDeps): Promise<Result> {
  const local = await diagnoseRules(req, { tools: deps.tools });
  if (local.state !== "unknown") return { status: local.state === "invalid" ? 400 : 200, body: withFlat(local) };

  const mode = req.mode ?? "error";
  const code = req.code?.trim() ? req.code : undefined;
  const key = fingerprint(mode, `${local.input}\n${code ?? ""}`);
  const hit = deps.store.cached(key, deps.cacheMs ?? 7 * 86_400_000);
  if (hit) {
    const r = JSON.parse(hit) as DiagnoseResponse;
    if (r.state === "answered" || r.state === "unknown") r.steps = [...r.steps, { label: "Answer reused", status: "done", note: "same error seen recently" }];
    return { status: 200, body: withFlat(r) };
  }

  const steps: Step[] = [...local.steps];
  const r = retrieve(deps.store, `${local.input}\n${code ?? ""}`);
  const repos = [...new Set(r.hits.map((h) => h.source))];
  const unknown = (extra: Step[], facts: Fact[] = local.facts): Result => ({ status: 200, body: withFlat({ state: "unknown", facts, steps: [...steps, ...extra], input: local.input, via: "api" }) });

  if (!r.strong) return unknown([{ label: "ME repositories searched", status: "done", note: "nothing close enough to answer from, so Doctor will not guess" }]);
  steps.push({ label: "ME repositories searched", status: "done", note: `${r.hits.length} passages from ${repos.join(", ")}` });

  const facts = [...local.facts, ...(await probe(local.input, deps.tools))];
  if (!deps.chat) return unknown([{ label: "AI answer", status: "skipped", note: "not configured on this server" }], facts);
  if (!deps.budget.take()) return { status: 429, body: { state: "busy" } };

  let reply;
  try {
    reply = await deps.chat(prompt(local.input, code, r, facts));
  } catch (e) {
    if (e instanceof GroqLimitError) return { status: 429, body: { state: "busy" } };
    // the AI service's own error, never the user's input
    console.log(JSON.stringify({ event: "ai_failed", message: (e as Error).message.slice(0, 300) }));
    return unknown([{ label: "AI answer", status: "failed", note: "the AI service did not answer" }], facts);
  }
  deps.budget.spend(reply.tokens);

  const j = parseJson(reply.content);
  const cited = (Array.isArray(j?.sources) ? j.sources : [])
    .map((s) => /S(\d+)/.exec(String(s))?.[1])
    .map((n) => (n ? r.hits[Number(n) - 1] : undefined))
    .filter((h): h is NonNullable<typeof h> => Boolean(h));
  const sourceText = cited.map((h) => h.text).join("\n");
  const proposed = Array.isArray(j?.fix) ? j.fix.map(String).filter(Boolean).slice(0, 6) : [];
  const fix = proposed.filter((f) => groundedStep(f, sourceText));
  const dropped = proposed.length - fix.length;
  const cause = typeof j?.cause === "string" ? j.cause.trim() : "";

  let result: Result;
  if (j?.known === true && cause && fix.length && cited.length) {
    const diagnosis: Diagnosis = {
      known: true,
      title: "From ME's code and docs",
      cause,
      fix,
      sources: [...new Set(cited.map((h) => h.url))],
      evidence: typeof j.evidence === "string" && j.evidence.trim() ? [{ text: j.evidence.trim().slice(0, 300), file: cited[0]!.path }] : [],
      also: [],
    };
    steps.push({ label: "AI answer", status: "done", note: `${reply.model}, cites ${cited.length} source${cited.length === 1 ? "" : "s"}${dropped ? `; ${dropped} unbacked step${dropped === 1 ? "" : "s"} removed` : ""}` });
    result = { status: 200, body: withFlat({ state: "answered", diagnosis, findings: [], facts, steps, input: local.input, via: "api" }) };
  } else {
    const why = j?.known !== true ? "said the sources do not explain it" : !cited.length ? "cited no source" : !fix.length ? "gave no fix step Doctor could back" : "gave no cause";
    result = unknown([{ label: "AI answer", status: "done", note: `${reply.model} ${why}, so Doctor will not guess` }], facts);
  }
  deps.store.cache(key, JSON.stringify(result.body));
  return result;
}
