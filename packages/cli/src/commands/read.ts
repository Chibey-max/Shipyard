import {
  RestClient,
  convertAddress,
  describeMeId,
  explorerAddress,
  explorerTx,
  isAddressLike,
  readMeId,
  umecToMec,
  type MeId,
} from "@shipyard-me/sdk";
import { CliError, type Context } from "../context.ts";
import type { Output } from "../output.ts";

function needAddress(a: string | undefined): string {
  if (!a || !isAddressLike(a)) throw new CliError(`not a me1 or 0x address: ${a ?? "(none)"}`, "INPUT");
  return a;
}

/** shipyard meid <address> */
export async function meid(ctx: Context, address?: string): Promise<Output> {
  const a = needAddress(address);
  const id: MeId = await readMeId(a, ctx.net, { fetch: ctx.fetch });
  const { evm } = convertAddress(a);
  const lines = [
    `ME ID   ${describeMeId(id)}`,
    `Status  ${id.status}`,
    `Level   ${id.level}`,
    `me1     ${id.address}`,
    `0x      ${evm}`,
  ];
  if (id.subAccount) lines.push(`Sub-account  ${id.subAccount}`);
  if (id.status === "none") {
    lines.push("", "No ME ID on this address. If it is a sub-account, look up its main address instead.");
    if (ctx.net.faucet) lines.push(`Testnet ME IDs: ${ctx.net.faucet}`);
  }
  // The DID is an identifier of a person: shown only as its presence, not printed.
  return {
    json: { network: ctx.net.name, address: id.address, evm, status: id.status, level: id.level, verified: id.status === "active", subAccount: id.subAccount || null, hasDid: id.did !== "" },
    text: lines.join("\n"),
  };
}

/** shipyard balance <address> */
export async function balance(ctx: Context, address?: string): Promise<Output> {
  const a = needAddress(address);
  const b = await new RestClient(ctx.net, { fetch: ctx.fetch }).balance(a);
  const mec = umecToMec(b.umec);
  const lines = [`${mec} MEC  (${b.umec} umec)`, `Address  ${b.address}`, `Explorer ${explorerAddress(ctx.net, b.address)}`];
  for (const o of b.others) lines.push(`Also     ${o.amount} ${o.denom}`);
  return {
    json: { network: ctx.net.name, address: b.address, umec: b.umec.toString(), mec, others: b.others.map((o) => ({ denom: o.denom, amount: o.amount.toString() })) },
    text: lines.join("\n"),
  };
}

/** shipyard tx <hash> */
export async function tx(ctx: Context, hash?: string): Promise<Output> {
  if (!hash) throw new CliError("give a transaction hash", "INPUT");
  const t = await new RestClient(ctx.net, { fetch: ctx.fetch }).tx(hash);
  const link = explorerTx(ctx.net, t.hash);
  const lines = [
    `${t.ok ? "Success" : `Failed (code ${t.code}${t.codespace ? `, ${t.codespace}` : ""})`}`,
    `Hash     ${t.hash}`,
    `Height   ${t.height}`,
    `Time     ${t.time}`,
    `Gas      ${t.gasUsed} / ${t.gasWanted}`,
    `Messages ${t.messages.map((m) => m.type.split(".").pop()).join(", ") || "none"}`,
  ];
  if (t.memo) lines.push(`Memo     ${t.memo}`);
  if (!t.ok) lines.push(`Log      ${t.rawLog}`, "", `Not sure why? shipyard doctor "${t.rawLog.slice(0, 120).replace(/"/g, "'")}"`);
  lines.push(`Explorer ${link}`);
  return { json: { network: ctx.net.name, ...t, explorer: link }, text: lines.join("\n"), ok: t.ok };
}

/** shipyard convert <address> */
export async function convert(_ctx: Context, address?: string): Promise<Output> {
  const a = needAddress(address);
  const { me1, evm } = convertAddress(a);
  return {
    json: { me1, evm },
    text: [`me1  ${me1}`, `0x   ${evm}`, "", "Same 20 bytes, two encodings. No hashing involved."].join("\n"),
  };
}
