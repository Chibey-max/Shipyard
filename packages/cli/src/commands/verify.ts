import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Interface, id as keccakId } from "ethers";
import { RestClient, USER_AGENT, readMeId, type Fetch, type Network } from "@shipyard-me/sdk";
import { CliError, type Context } from "../context.ts";
import type { Output } from "../output.ts";

/** One expectation on a claim's answer: the value at `path` must match. */
export interface Expect {
  path: string;
  eq?: string;
  gte?: number;
  includes?: string;
  /** for a call that must revert: the custom error, as a signature such as "AlreadyVoted(address)" */
  error?: string;
}

interface Base {
  id: string;
  group: string;
  what: string;
  expect?: Expect[];
}

export type Claim =
  | (Base & { kind: "evm_code"; address: string })
  | (Base & { kind: "evm_call"; to: string; call: string; args?: unknown[]; from?: string })
  | (Base & { kind: "cw_contract"; address: string })
  | (Base & { kind: "cw_query"; contract: string; msg: unknown })
  | (Base & { kind: "tx"; hash: string })
  | (Base & { kind: "meid"; address: string });

export interface Claims {
  about?: string;
  network: string;
  claims: Claim[];
}

/** What the chain answered for each claim, saved so --offline can check the same claims later. */
export interface Snapshot {
  savedAt: string;
  network: string;
  answers: Record<string, unknown>;
}

export interface VerifyOptions {
  offline?: boolean;
  /** write the live answers to the snapshot file */
  save?: boolean;
  claims?: string;
  snapshot?: string;
}

export interface ClaimResult {
  id: string;
  group: string;
  what: string;
  ok: boolean;
  detail: string;
}

/**
 * The claims and snapshot ship inside the npm package (dist/verify/); in a clone they are read from
 * evidence/. A --claims or --snapshot path wins over both.
 */
export function defaultFile(name: "claims.json" | "verify-snapshot.json"): string {
  const candidates = [new URL(`../verify/${name}`, import.meta.url), new URL(`../../../../evidence/${name}`, import.meta.url)];
  for (const c of candidates) {
    const p = fileURLToPath(c);
    if (existsSync(p)) return p;
  }
  return fileURLToPath(candidates[candidates.length - 1]!);
}

function readJson<T>(path: string, what: string): T {
  if (!existsSync(path)) throw new CliError(`no ${what} at ${path}`, "INPUT");
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch (e) {
    throw new CliError(`${what} at ${path} is not valid JSON: ${(e as Error).message}`, "INPUT");
  }
}

/** Reads one value out of a nested answer: "values.0", "member.deposit_id". */
export function at(obj: unknown, path: string): unknown {
  let cur: unknown = obj;
  for (const key of path.split(".")) {
    if (cur === null || cur === undefined || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return cur;
}

/** Checks an answer against a claim's expectations; returns the failures, empty when it holds. */
export function check(answer: unknown, expect: Expect[] = []): string[] {
  const problems: string[] = [];
  for (const e of expect) {
    const v = at(answer, e.path);
    const s = v === undefined || v === null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    if (e.error !== undefined) {
      const want = keccakId(e.error).slice(0, 10);
      if (s.toLowerCase() !== want) problems.push(`expected revert ${e.error} (${want}), got ${s || "no revert"}`);
    } else if (e.eq !== undefined && s !== e.eq) problems.push(`${e.path} is ${s || "(missing)"}, expected ${e.eq}`);
    else if (e.gte !== undefined && !(Number(s) >= e.gte)) problems.push(`${e.path} is ${s || "(missing)"}, expected at least ${e.gte}`);
    else if (e.includes !== undefined && !s.includes(e.includes)) problems.push(`${e.path} is ${s || "(missing)"}, expected it to include "${e.includes}"`);
  }
  return problems;
}

async function rpc(net: Network, f: Fetch, method: string, params: unknown[]): Promise<{ result?: string; error?: { message: string; data?: string } }> {
  if (!net.evmRpc) throw new Error(`${net.name} has no EVM RPC`);
  const res = await f(net.evmRpc, {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": USER_AGENT },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`EVM RPC answered HTTP ${res.status}`);
  return (await res.json()) as { result?: string; error?: { message: string; data?: string } };
}

/** Asks the chain one claim's question and returns the answer in the shape the expectations read. */
export async function ask(claim: Claim, net: Network, f: Fetch): Promise<unknown> {
  const rest = new RestClient(net, { fetch: f });
  switch (claim.kind) {
    case "evm_code": {
      const r = await rpc(net, f, "eth_getCode", [claim.address, "latest"]);
      if (r.error) throw new Error(r.error.message);
      return { bytes: Math.max(0, ((r.result ?? "0x").length - 2) / 2) };
    }
    case "evm_call": {
      const sig = claim.call.replace(/\)\(/, ") view returns (");
      const iface = new Interface([`function ${sig}`]);
      const fn = iface.fragments[0]! as import("ethers").FunctionFragment;
      const data = iface.encodeFunctionData(fn, claim.args ?? []);
      const r = await rpc(net, f, "eth_call", [{ to: claim.to, data, ...(claim.from ? { from: claim.from } : {}) }, "latest"]);
      if (r.error) return { revert: String(r.error.data ?? "").slice(0, 10) || r.error.message };
      const values = iface.decodeFunctionResult(fn, r.result ?? "0x").toArray().map((v) => (Array.isArray(v) ? v.map(String).join(",") : String(v)));
      return { values };
    }
    case "cw_contract": {
      const r = (await rest.get(`/cosmwasm/wasm/v1/contract/${claim.address}`)) as { contract_info?: Record<string, unknown> };
      return r.contract_info ?? {};
    }
    case "cw_query": {
      const b64 = Buffer.from(JSON.stringify(claim.msg)).toString("base64");
      const r = (await rest.get(`/cosmwasm/wasm/v1/contract/${claim.contract}/smart/${b64}`)) as { data?: unknown };
      return r.data ?? {};
    }
    case "tx": {
      const t = await rest.tx(claim.hash);
      return { ok: t.ok, code: t.code, height: t.height, hash: t.hash, log: t.rawLog };
    }
    case "meid": {
      const m = await readMeId(claim.address, net, { fetch: f });
      return { status: m.status, level: m.level };
    }
  }
}

/** The claim holds when its expectations do; a deployment claim with none must have code. */
function judge(claim: Claim, answer: unknown): string[] {
  if (claim.kind === "evm_code" && !claim.expect) return Number(at(answer, "bytes")) > 0 ? [] : ["no contract code at this address"];
  return check(answer, claim.expect);
}

/** A short, non-identifying summary of what the chain said. */
function summary(claim: Claim, answer: unknown): string {
  switch (claim.kind) {
    case "evm_code":
      return `${at(answer, "bytes")} bytes of code`;
    case "tx":
      return `${at(answer, "ok") ? "success" : `failed, code ${at(answer, "code")}`}, block ${at(answer, "height")}`;
    case "meid":
      return `${at(answer, "status")}, level ${at(answer, "level")}`;
    case "cw_contract":
      return `code ${at(answer, "code_id")}`;
    case "evm_call": {
      const r = at(answer, "revert");
      return r ? `reverted ${r}` : `returned ${(at(answer, "values") as string[] | undefined)?.join(", ") ?? ""}`;
    }
    default:
      return claim.expect?.map((e) => `${e.path} ${String(at(answer, e.path) ?? "")}`).join(", ") ?? "answered";
  }
}

/**
 * shipyard verify: re-reads every deployment, proof and template Shipyard cites on ME testnet and
 * checks each against its expected answer. --offline checks the saved snapshot instead.
 */
export async function verify(ctx: Context, opts: VerifyOptions = {}): Promise<Output> {
  const claimsPath = opts.claims ?? defaultFile("claims.json");
  const snapPath = opts.snapshot ?? defaultFile("verify-snapshot.json");
  const file = readJson<Claims>(claimsPath, "claims file");
  if (!Array.isArray(file.claims) || !file.claims.length) throw new CliError(`no claims in ${claimsPath}`, "INPUT");
  if (opts.offline && opts.save) throw new CliError("--save needs a live run; drop --offline", "INPUT");
  if (!opts.offline && file.network !== ctx.net.name) throw new CliError(`these claims are for ${file.network}; run with --network ${file.network}`, "INPUT");

  const snap = opts.offline ? readJson<Snapshot>(snapPath, "snapshot") : undefined;
  const f: Fetch = ctx.fetch ?? fetch;
  const answers: Record<string, unknown> = {};
  const results: ClaimResult[] = [];

  for (const claim of file.claims) {
    let answer: unknown;
    try {
      if (snap) {
        if (!(claim.id in snap.answers)) {
          results.push({ id: claim.id, group: claim.group, what: claim.what, ok: false, detail: "not in the snapshot; run shipyard verify --save" });
          continue;
        }
        answer = snap.answers[claim.id];
      } else {
        ctx.log(`checking ${claim.id}`);
        answer = await ask(claim, ctx.net, f);
      }
    } catch (e) {
      results.push({ id: claim.id, group: claim.group, what: claim.what, ok: false, detail: `could not read: ${(e as Error).message}` });
      continue;
    }
    answers[claim.id] = answer;
    const problems = judge(claim, answer);
    results.push({ id: claim.id, group: claim.group, what: claim.what, ok: problems.length === 0, detail: problems.length ? problems.join("; ") : summary(claim, answer) });
  }

  const passed = results.filter((r) => r.ok).length;
  const allOk = passed === results.length;
  if (opts.save) {
    if (!allOk) throw new CliError(`${results.length - passed} claims failed; the snapshot was not saved`, "VERIFY_FAILED");
    const out: Snapshot = { savedAt: new Date().toISOString(), network: ctx.net.name, answers };
    writeFileSync(snapPath, JSON.stringify(out, null, 2) + "\n");
  }

  const lines: string[] = [];
  let group = "";
  for (const r of results) {
    if (r.group !== group) {
      group = r.group;
      lines.push("", group);
    }
    lines.push(`  ${r.ok ? "PASS" : "FAIL"}  ${r.what}: ${r.detail}`);
  }
  const source = snap ? `snapshot of ${snap.savedAt} (offline)` : `ME ${ctx.net.name}, live`;
  lines.push("", `${passed} of ${results.length} claims hold, checked against ${source}.`);
  if (opts.save) lines.push(`Snapshot saved to ${snapPath}`);
  if (!allOk) lines.push("A claim that fails means the chain no longer says what Shipyard's records say. Check the claim's address or hash, or run shipyard doctor on the error.");

  return {
    json: { network: ctx.net.name, mode: snap ? "offline" : "live", snapshot: snap?.savedAt ?? null, passed, total: results.length, results },
    text: lines.join("\n").trimStart(),
    ok: allOk,
  };
}
