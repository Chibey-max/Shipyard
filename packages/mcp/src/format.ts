import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Output } from "@shipyard-me/cli";

const MAX_TEXT = 1500;

function short(text: string): string {
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}\n... (cut; full data in structuredContent)` : text;
}

function plain(v: unknown): Record<string, unknown> {
  const json = JSON.parse(JSON.stringify(v ?? {}, (_k, x) => (typeof x === "bigint" ? x.toString() : x)));
  return json && typeof json === "object" && !Array.isArray(json) ? json : { value: json };
}

/** Suggests a Doctor check for a failure (MCP-04). */
export function doctorSuggestion(error: string): string {
  return `Not sure why? Call the doctor tool with {"error": ${JSON.stringify(error.slice(0, 200))}}.`;
}

/** A finished command: short text for the agent, full data as structured content. */
export function toResult(out: Output, opts: { suggestDoctor?: boolean } = {}): CallToolResult {
  let text = out.text;
  if (out.ok === false && opts.suggestDoctor !== false) {
    const firstLine = text.split("\n").find((l) => /error|fail|revert/i.test(l)) ?? text.split("\n")[0] ?? "";
    text += `\n${doctorSuggestion(firstLine)}`;
  }
  return { content: [{ type: "text", text: short(text) }], structuredContent: plain(out.json), isError: false };
}

/** A failed call: code, message, hint and a Doctor suggestion. */
export function toError(e: unknown, opts: { suggestDoctor?: boolean } = {}): CallToolResult {
  const err = e as { code?: unknown; message?: unknown; hint?: unknown };
  const code = typeof err?.code === "string" ? err.code : "ERROR";
  const message = typeof err?.message === "string" ? err.message : String(e);
  const lines = [`${code}: ${message}`];
  if (typeof err?.hint === "string") lines.push(err.hint);
  if (opts.suggestDoctor !== false && !NO_DOCTOR.has(code)) lines.push(doctorSuggestion(`${code}: ${message}`));
  return { content: [{ type: "text", text: short(lines.join("\n")) }], structuredContent: { error: { code, message } }, isError: true };
}

/** Refusals and input mistakes the agent fixes itself; Doctor adds nothing there. */
const NO_DOCTOR = new Set(["INPUT", "REFUSED_NO_CONFIRM", "REFUSED_MAINNET", "NO_KEY", "NO_SIGNERS", "WRONG_KEY"]);
