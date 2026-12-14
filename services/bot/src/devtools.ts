// Developer commands (BOT-04): the same reads and the same Doctor answer as `shipyard meid`, `shipyard tx`
// and `shipyard doctor`, written for a chat message.
import { ChainTools, askDoctor, doctorApi, type DiagnoseResponse } from "@shipyard-me/doctor";
import { RestClient, TESTNET, convertAddress, describeMeId, explorerAddress, explorerTx, isAddressLike, readMeId } from "@shipyard-me/sdk";
import { HTTP, uaFetch } from "./chain.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Messages are HTML; the caller sends them with parse_mode HTML. */
export async function meidText(arg: string): Promise<string> {
  const a = arg.trim();
  if (!isAddressLike(a)) return "Usage: /meid &lt;me1 or 0x address&gt;";
  const id = await readMeId(a, TESTNET, HTTP);
  const { evm } = convertAddress(a);
  const lines = [`<b>${esc(describeMeId(id))}</b>`, `Status  ${id.status}`, `Level   ${id.level}`, `me1     <code>${id.address}</code>`, `0x      <code>${evm}</code>`];
  if (id.subAccount) lines.push(`Sub-account  <code>${esc(id.subAccount)}</code>`);
  if (id.status === "none") lines.push("", "No ME ID on this address. If it is a sub-account, look up its main address instead.", `Testnet ME IDs: ${TESTNET.faucet}`);
  lines.push(`<a href="${explorerAddress(TESTNET, id.address)}">Explorer</a>`);
  return lines.join("\n");
}

export async function txText(arg: string): Promise<string> {
  const h = arg.trim();
  if (!/^(0x)?[0-9a-fA-F]{64}$/.test(h)) return "Usage: /tx &lt;transaction hash&gt; (Cosmos or EVM)";
  let t;
  try {
    t = await new RestClient(TESTNET, HTTP).tx(h);
  } catch (e) {
    if ((e as { code?: string }).code === "NOT_FOUND") return `No transaction ${esc(h)} on ME testnet. Check the hash and the network.`;
    throw e;
  }
  const lines = [
    `<b>${t.ok ? "Success" : `Failed (code ${t.code}${t.codespace ? `, ${esc(t.codespace)}` : ""})`}</b>`,
    `Hash     <code>${t.hash}</code>`,
    `Height   ${t.height}`,
    `Time     ${esc(t.time)}`,
    `Gas      ${t.gasUsed} / ${t.gasWanted}`,
    `Messages ${esc(t.messages.map((m) => m.type.split(".").pop()).join(", ") || "none")}`,
  ];
  if (t.memo) lines.push(`Memo     ${esc(t.memo)}`);
  if (!t.ok) lines.push(`Log      ${esc(t.rawLog.slice(0, 600))}`, "", `Not sure why? /doctor ${esc(t.rawLog.slice(0, 120))}`);
  lines.push(`<a href="${explorerTx(TESTNET, t.hash)}">Explorer</a>`);
  return lines.join("\n");
}

export async function doctorText(arg: string, doctorUrl: string): Promise<string> {
  const q = arg.trim();
  if (!q) return "Usage: /doctor &lt;error text&gt; or /doctor &lt;transaction hash&gt;";
  const req = /^(0x)?[0-9a-fA-F]{64}$/.test(q) ? { mode: "tx" as const, tx: q, source: "bot" } : { mode: "error" as const, error: q.slice(0, 4000), source: "bot" };
  // 25 s: the free Doctor host can be asleep; askDoctor then keeps the rules' answer and says the API did not answer
  const r = await askDoctor(req, { tools: new ChainTools({ net: TESTNET, fetch: uaFetch }), api: doctorApi(doctorUrl, uaFetch, 25_000) });
  return renderAnswer(r);
}

/** shipyard doctor's renderAnswer (packages/cli/src/commands/doctor.ts), in chat HTML. */
export function renderAnswer(r: DiagnoseResponse): string {
  switch (r.state) {
    case "invalid":
      return `Doctor: ${esc(r.message)}`;
    case "busy":
      return "Doctor is busy: its free AI budget is used up for now. Try again in a minute.";
    case "tx_not_found":
      return `Not found: no transaction ${esc(r.input)} on ME testnet. Check the hash and the network.`;
    case "tx_ok":
      return ["<b>The transaction succeeded (code 0).</b>", ...r.facts.map((f) => `${esc(f.label)}  ${esc(f.value)}`), `<a href="${r.explorer}">Explorer</a>`].join("\n");
    default:
  }
  const lines: string[] = [];
  if (r.state === "answered") {
    const d = r.diagnosis;
    lines.push(`<b>Doctor: ${esc(d.title ?? "Diagnosis")}</b>${d.rule ? ` [${esc(d.rule)}]` : ""}`);
    lines.push(`<b>Cause</b>  ${esc(d.cause)}`);
    lines.push("<b>Fix</b>");
    d.fix.forEach((f, i) => lines.push(`${i + 1}. ${esc(f)}`));
    if (d.sources.length) lines.push("<b>Sources</b>", ...d.sources.slice(0, 4).map((u) => esc(u)));
  } else {
    lines.push("<b>Doctor is not sure.</b> No rule or ME source backs an answer, so it will not guess.");
    lines.push("Ask in ME's developer chat with the full error, or run shipyard doctor in your project folder.");
  }
  if (r.facts.length) lines.push(`Chain  ${esc(r.facts.map((f) => `${f.label} ${f.value}`).join(" · "))}`);
  const failed = r.steps.filter((s) => s.status === "failed");
  if (failed.length) lines.push(`Note  ${esc(failed.map((s) => `${s.label}${s.note ? ` (${s.note})` : ""}`).join(" · "))}`);
  return lines.join("\n");
}
