// Doctor's full answer (DOC-04): rules first; if no rule matches, search ME's repos, read the live
// chain, and ask Groq for a diagnosis that may only use those sources and must cite them. When the
// sources are thin or the model cannot back an answer, Doctor says it is not sure.
import { diagnoseRules, flatten, type ChainTools, type DiagnoseRequest, type DiagnoseResponse, type Diagnosis, type Fact, type FlatAnswer, type Step } from "@shipyard-me/doctor";
import { GroqLimitError, MODELS, type Chat, type ChatMessage } from "./groq.ts";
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

/** Bump when the prompt or the checks change, so cached answers from the old ones are not reused. */
export const ANSWER_VERSION = 10;

/**
 * Errors from tools that are not ME, which the model sometimes "explains" from an unrelated passage
 * (a docker-compose file, a database table). Doctor declines these without asking the model, unless
 * the text also names something on chain.
 */
const OFF_TOPIC: [RegExp, string][] = [
  [/violates (unique|foreign key|not-null|check) constraint|SQLSTATE|relation "[^"]+" does not exist|ER_DUP_ENTRY|E11000 duplicate key|MongoServerError|PrismaClient\w*Error/i, "database"],
  [/Error response from daemon|Cannot connect to the Docker daemon|port is already allocated|docker: /i, "Docker"],
  [/Hydration failed|did not match\. Server:|Text content does not match server-rendered HTML/i, "React"],
  [/Traceback \(most recent call last\)|ModuleNotFoundError|KeyError: /, "Python"],
];
const CHAIN_WORDS = /\b(me1[0-9a-z]{6,}|0x[0-9a-f]{6,}|u?mec|cosm\w*|wasm\w*|evm|ethers|viem|web3|solidity|revert\w*|gas|nonce|tx|txhash|chain|contract|med|ethermint|metamask|wallet|hardhat|foundry|forge|me id|wstaking|staking|faucet|rpc|lcd)\b/i;

/** The kind of non-ME error this is, or null when it may be about ME. */
export function offTopic(text: string): string | null {
  if (CHAIN_WORDS.test(text)) return null;
  return OFF_TOPIC.find(([re]) => re.test(text))?.[1] ?? null;
}

export const SYSTEM = `You are Shipyard Doctor, an expert diagnostician for developers building on ME Network (MetaEarth): a Cosmos SDK 0.47 chain with CosmWasm (wasmd 0.43, wasmvm 1.4) and an Ethermint EVM (go-ethereum 1.10). Testnet chain ID mechain_400-1, EVM chain ID 400, coin MEC with 8 decimals (1 MEC = 100000000 umec; EVM balances are umec times 10^10).

You get numbered SOURCES: ME's own code and docs, the upstream code ME runs (Cosmos SDK fork, wasmd, CosmWasm, go-ethereum, OpenZeppelin Contracts), and Shipyard's casebook and findings, which hold verified fixes for ME testnet. You also get CHAIN FACTS read live from ME testnet.

How to answer:
1. Find the source passage that raises or explains this exact error: the same message text, error name, error code or selector. Shipyard casebook entries are written for these errors; prefer them for fix steps when one matches.
2. Explain the cause in one or two plain sentences for this developer's case, using the details in their error (numbers, names, addresses) and the chain facts.
3. Give 2 to 4 concrete fix steps that work on ME testnet: exact commands, code, config keys and values.

Rules:
- known=true only when a source contains this error or plainly explains its mechanism. A wrong answer is worse than "not sure".
- Answer known=false for errors from databases, web frameworks (React, Next.js), bundlers, containers, operating systems or the developer's own application code, even when a source happens to share some words with the error. Doctor only diagnoses ME chain, contract, wallet and SDK errors.
- You may use general Solidity, Rust, CosmWasm, ethers, CosmJS and Foundry knowledge to write standard code in a fix step. Every ME-specific fact (endpoints, fees, limits, chain IDs, module behaviour, CLI commands) must come from the SOURCES, the CHAIN FACTS or the list below.
- Cite only sources you actually used, by S number. Do not cite a passage just because it shares words with the error.
- "evidence" must be a line copied exactly from one cited source.
- Only use URLs, endpoints and CLI commands that appear in the SOURCES or in this list. Never invent one:
  - Hub REST https://beta-hub-1317.explorer-testnet.me (every GET path such as /cosmos/..., /metaearth/..., /cosmwasm/...), RPC https://beta-hub-26657.explorer-testnet.me (only for med --node), EVM JSON-RPC https://beta-hub-8545.explorer-testnet.me
  - Explorer https://www.explorer-testnet.me, faucet https://www.mec.me/en-US/faucet
  - ME Hub's CLI binary is med; only use med subcommands shown in the SOURCES (for example med query auth account <address>)
  - Shipyard CLI commands: shipyard meid, balance, tx (reads a transaction), convert, compile (builds the wasm or the Solidity; it makes no schema, use cargo schema), test, deploy, attest, doctor

Reply with one JSON object and nothing else:
{"known": boolean, "cause": "one or two plain sentences", "fix": ["short imperative steps"], "sources": ["S1", "S3"], "evidence": "exact line from a cited source"}`;

/** Hosts an answer may link to besides its cited sources. */
const ALLOWED_URL = /^https:\/\/(beta-hub-(1317|26657|8545)\.explorer-testnet\.me|www\.explorer-testnet\.me|www\.mec\.me|docs\.mec\.me|github\.com\/(openmetaearth|Chibey-max)\/)/;
const SHIPYARD_COMMANDS = new Set(["meid", "balance", "tx", "convert", "compile", "test", "deploy", "attest", "doctor", "config", "help"]);
/** Every flag the shipyard CLI parses (packages/cli/src/main.ts); the model invented --schema live on Dec 12. */
const SHIPYARD_FLAGS = new Set(["json", "network", "contract", "args", "label", "rpc", "yes", "signers", "subject", "main", "min-level", "transfer", "relay", "error", "tx", "offline", "color", "no-color", "version", "help"]);

/**
 * A fix step is dropped when it names a shipyard subcommand that does not exist, uses shipyard tx to
 * send anything (it only reads), or links a URL that is neither an ME endpoint nor in the cited text.
 * Prompt rules alone did not stop the model inventing these on ME testnet (Dec 11).
 */
export function groundedStep(step: string, sourceText: string, knownCli?: (name: string) => boolean): boolean {
  // med <tx|query|q> <module> <command>: the command must exist in an indexed CLI source, or be quoted
  // in the cited text. The model invented "med tx evm call" on Dec 11.
  for (const m of step.matchAll(/\bmed\s+(tx|query|q)\s+([a-z][a-z0-9-]*)\s+([a-z][a-z0-9-]*)/g)) {
    if (sourceText.includes(m[0])) continue;
    if (!knownCli || !knownCli(m[3]!)) return false;
  }
  for (const m of step.matchAll(/\bshipyard\s+([a-z][a-z-]*)(?:\s+([a-z]+))?/g)) {
    if (!SHIPYARD_COMMANDS.has(m[1]!)) return false;
    if (m[1] === "tx" && m[2] && /^(call|send|sign|broadcast|submit|exec|execute)$/.test(m[2])) return false;
    // shipyard compile builds; it does not make a CosmWasm schema (the model said it does, Dec 12)
    if (m[1] === "compile" && /schema/i.test(step)) return false;
    // the command runs to the closing backtick or the end of the line
    const rest = step.slice(m.index! + m[0].length).split(/[`\n]/)[0]!;
    for (const f of rest.matchAll(/(?:^|\s)--([a-z][a-z-]*)/g)) if (!SHIPYARD_FLAGS.has(f[1]!)) return false;
  }
  for (const m of step.matchAll(/https?:\/\/[^\s)`'"<>]+/g)) {
    const url = m[0].replace(/[.,;:]+$/, "");
    if (!ALLOWED_URL.test(url) && !sourceText.includes(url)) return false;
  }
  return true;
}

/**
 * REST paths (/cosmos/..., /metaearth/..., /cosmwasm/..., /ethermint/...) are served on port 1317, not the
 * 26657 RPC port. The model put a REST path on the RPC host live on Dec 12, which returns nothing useful.
 */
export function fixRestPort(step: string): string {
  return step.replace(/https:\/\/beta-hub-26657\.explorer-testnet\.me(?=\/(cosmos|metaearth|cosmwasm|ethermint|me)\/)/g, "https://beta-hub-1317.explorer-testnet.me");
}

/** Every Cosmos transaction on ME pays at least 10000umec; the model wrote --fees 2000umec live on Dec 12. */
export function fixMinFee(step: string): string {
  return step.replace(/--fees[ =](\d+)umec\b/g, (m, n: string) => (Number(n) < 10_000 ? "--fees 10000umec" : m));
}

/** The "Fix:" bullets of a casebook entry, each joined onto one line. */
export function casebookFix(text: string): string[] {
  const at = text.search(/^Fix:\s*$/m);
  if (at < 0) return [];
  const out: string[] = [];
  for (const line of text.slice(at).split("\n").slice(1)) {
    if (/^- /.test(line)) out.push(line.slice(2).trim());
    else if (/^\s+\S/.test(line) && out.length) out[out.length - 1] += ` ${line.trim()}`;
    else if (line.trim() === "" && out.length) continue;
    else if (out.length) break;
  }
  return out.slice(0, 6);
}

const squash = (t: string) => t.replace(/\s+/g, " ").trim();

/** Keeps the model's evidence line only if it really is in a cited source, and names that file. */
export function evidenceFrom(ev: unknown, cited: { path: string; text: string }[]): { text: string; file: string }[] {
  if (typeof ev !== "string") return [];
  const raw = squash(ev);
  // the model sometimes wraps the line in quotes of its own
  for (const line of [raw, raw.replace(/^(["'`])(.*)\1$/, "$2")]) {
    if (line.length < 8) continue;
    const hit = cited.find((h) => squash(h.text).includes(line));
    if (hit) return [{ text: line.slice(0, 300), file: hit.path }];
  }
  return [];
}

/**
 * Rejoins a step the model split by writing unescaped quotes inside it, which can still parse as
 * JSON: ["If you own it", "send an", "unpause()", "transaction"] (live on Dec 12). A piece joins the
 * step before it when that step is unfinished and the piece starts lower case or is short.
 */
export function joinFragments(steps: string[]): string[] {
  const out: string[] = [];
  for (const step of steps) {
    const prev = out[out.length - 1];
    const fragment = !/^[A-Z]/.test(step) || step.split(/\s+/).length < 3;
    // an open bracket or a trailing "e.g." also means the step before it is unfinished
    const open = prev !== undefined && ((prev.match(/\(/g)?.length ?? 0) > (prev.match(/\)/g)?.length ?? 0) || /\b(e\.g|i\.e)\.$/.test(prev));
    if (prev !== undefined && (open || !/[.!?:;][`'")\]]*$/.test(prev)) && fragment) out[out.length - 1] = `${prev} ${step}`;
    else out.push(step);
  }
  return out;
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
  // characters of sources, about 2,500 tokens: Groq's free tier gives each model 8,000 tokens a minute,
  // so a smaller prompt means more answers from the best model before it is rate limited
  let budget = 9_000;
  const sources: string[] = [];
  r.hits.forEach((h, i) => {
    if (budget < 200) return;
    const text = h.text.slice(0, Math.min(1_600, budget));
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
  const key = fingerprint(`${mode}@${ANSWER_VERSION}`, `${local.input}\n${code ?? ""}`);
  const hit = deps.store.cached(key, deps.cacheMs ?? 7 * 86_400_000);
  if (hit) {
    const r = JSON.parse(hit) as DiagnoseResponse;
    if (r.state === "answered" || r.state === "unknown") r.steps = [...r.steps, { label: "Answer reused", status: "done", note: "same error seen recently" }];
    return { status: 200, body: withFlat(r) };
  }

  const steps: Step[] = [...local.steps];
  const kind = offTopic(`${local.input}\n${code ?? ""}`);
  if (kind)
    return {
      status: 200,
      body: withFlat({ state: "unknown", facts: local.facts, steps: [...steps, { label: "ME repositories searched", status: "skipped", note: `this is a ${kind} error, not an ME one; Doctor covers ME chain, contract, wallet and SDK errors` }], input: local.input, via: "api" }),
    };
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
  // the page numbers the steps itself, so drop the model's own "1." prefixes
  const proposed = Array.isArray(j?.fix) ? joinFragments(j.fix.map((f) => fixMinFee(fixRestPort(String(f).replace(/^\s*\d+[.)]\s*/, "").trim()))).filter(Boolean)).slice(0, 6) : [];
  const grounded = proposed.filter((f) => groundedStep(f, sourceText, (n) => deps.store.hasCliCommand(n)));
  const dropped = proposed.length - grounded.length;
  // when the model invented steps but cited a casebook entry, that entry's own verified steps are the fix
  const book = dropped ? cited.map((h) => (/doctor-casebook\.md/.test(h.url) ? casebookFix(h.text) : [])).find((f) => f.length) : undefined;
  const fix = book ?? grounded;
  const cause = typeof j?.cause === "string" ? j.cause.trim() : "";

  let result: Result;
  if (j?.known === true && cause && fix.length && cited.length) {
    const diagnosis: Diagnosis = {
      known: true,
      title: "From ME's code and docs",
      cause,
      fix,
      sources: [...new Set(cited.map((h) => h.url))],
      evidence: evidenceFrom(j.evidence, cited),
      also: [],
    };
    steps.push({ label: "AI answer", status: "done", note: `${reply.model}, cites ${cited.length} source${cited.length === 1 ? "" : "s"}${dropped ? `; ${dropped} unbacked step${dropped === 1 ? "" : "s"} removed${book ? ", fix steps taken from the casebook" : ""}` : ""}` });
    result = { status: 200, body: withFlat({ state: "answered", diagnosis, findings: [], facts, steps, input: local.input, via: "api" }) };
  } else {
    const why = j?.known !== true ? "said the sources do not explain it" : !cited.length ? "cited no source" : !fix.length ? "gave no fix step Doctor could back" : "gave no cause";
    result = unknown([{ label: "AI answer", status: "done", note: `${reply.model} ${why}, so Doctor will not guess` }], facts);
  }
  // a smaller fallback model's "not sure" should not stick for a week; the best model may answer next time
  if (result.body.state === "answered" || reply.model === MODELS[0]) deps.store.cache(key, JSON.stringify(result.body));
  return result;
}
