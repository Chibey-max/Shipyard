// Reads one block from ME Hub's CometBFT RPC and turns its events into what Signals alerts on.
import { createHash } from "node:crypto";
import { isEvmAddress, isMe1, toMe1 } from "@shipyard-me/sdk";

/** The fee collector module account: every fee is a transfer to it, which is not worth an alert. */
export const FEE_COLLECTOR = "me17xpfvakm2amg962yls6f84z3kell8c5lr2wff2";

export interface Transfer {
  from: string;
  to: string;
  umec: bigint;
}

export interface Deploy {
  vm: "evm" | "wasm";
  /** the new contract (0x for EVM, me1 for CosmWasm), when the chain reports it */
  contract?: string;
  codeId?: string;
  creator?: string;
  /** EVM transaction hash, to look up the new contract's address */
  ethHash?: string;
}

export interface MeIdChange {
  change: "created" | "status";
  address: string;
  status: string;
}

export interface TxSummary {
  height: number;
  /** Cosmos hash, upper-case hex: what the explorer opens */
  hash: string;
  ok: boolean;
  /** every me1 account the transaction touched: signers, senders, recipients, EVM from and to */
  accounts: string[];
  transfers: Transfer[];
  deploys: Deploy[];
  meids: MeIdChange[];
  /** EVM contract called, as 0x, when there is one */
  evmTo?: string;
}

interface Attr {
  key: string;
  value: string;
}
interface Ev {
  type: string;
  attributes: Attr[];
}

/** Older CometBFT versions send event keys and values base64-encoded; ME's sends plain text. Handle both. */
function text(s: string, b64: boolean): string {
  return b64 ? Buffer.from(s, "base64").toString("utf8") : s;
}

function attrs(e: Ev, b64: boolean): Record<string, string> {
  const out: Record<string, string> = {};
  for (const a of e.attributes ?? []) out[text(a.key, b64)] = text(a.value ?? "", b64);
  return out;
}

function me1(s: string | undefined): string | undefined {
  if (!s) return undefined;
  try {
    return isMe1(s) || isEvmAddress(s) ? toMe1(s) : undefined;
  } catch {
    return undefined;
  }
}

/** umec in an amount list like "12umec,3ibc/..." */
function umecOf(amount: string): bigint {
  const m = /(\d+)umec(?:,|$)/.exec(amount);
  return m ? BigInt(m[1]!) : 0n;
}

export function txHash(base64Tx: string): string {
  return createHash("sha256").update(Buffer.from(base64Tx, "base64")).digest("hex").toUpperCase();
}

/** Turns /block and /block_results into one summary per transaction. */
export function summarize(height: number, txsBase64: string[], results: { code: number; events: Ev[] }[]): TxSummary[] {
  const KNOWN = new Set(["sender", "recipient", "amount", "action", "module", "fee", "spender", "receiver"]);
  const keys = results.flatMap((r) => (r.events ?? []).flatMap((e) => (e.attributes ?? []).map((a) => a.key)));
  const b64 = keys.length > 0 && !keys.some((k) => KNOWN.has(k));
  return results.map((r, i) => {
    const accounts = new Set<string>();
    const transfers: Transfer[] = [];
    const deploys: Deploy[] = [];
    const meids: MeIdChange[] = [];
    let evmTo: string | undefined;
    let ethTx = false;
    let ethHasRecipient = false;
    let evmFrom: string | undefined;
    let ethHash: string | undefined;
    let ethWei = 0n;
    for (const e of r.events ?? []) {
      const a = attrs(e, b64);
      switch (e.type) {
        case "message":
          for (const k of ["sender"]) {
            const v = me1(a[k]);
            if (v) accounts.add(v);
          }
          if (a.module === "evm" && a.sender) evmFrom = me1(a.sender);
          break;
        case "transfer": {
          const from = me1(a.sender);
          const to = me1(a.recipient);
          if (from) accounts.add(from);
          if (to && to !== FEE_COLLECTOR) accounts.add(to);
          const umec = umecOf(a.amount ?? "");
          if (from && to && to !== FEE_COLLECTOR && umec > 0n) transfers.push({ from, to, umec });
          break;
        }
        case "ethereum_tx":
          if ("txGasUsed" in a) {
            ethTx = true;
            ethHash = a.ethereumTxHash;
            if (/^\d+$/.test(a.amount ?? "")) ethWei = BigInt(a.amount!);
            if (a.recipient) {
              ethHasRecipient = true;
              evmTo = a.recipient;
              const v = me1(a.recipient);
              if (v) accounts.add(v);
            }
          }
          break;
        case "instantiate":
          deploys.push({ vm: "wasm", contract: a._contract_address, codeId: a.code_id, creator: me1(a.creator ?? a.sender) });
          break;
        case "create_did":
          if (a.address) meids.push({ change: "created", address: me1(a.address) ?? a.address, status: a.status ?? "" });
          break;
        case "update_did_status":
          if (a.address) meids.push({ change: "status", address: me1(a.address) ?? a.address, status: a.status ?? "" });
          break;
        default:
      }
    }
    if (ethTx && !ethHasRecipient) deploys.push({ vm: "evm", creator: evmFrom, ethHash });
    // an EVM value transfer carries MEC in 18 decimals; umec is 8, so divide by 10^10
    const evmToMe1 = me1(evmTo);
    if (ethWei > 0n && evmFrom && evmToMe1 && !transfers.length) transfers.push({ from: evmFrom, to: evmToMe1, umec: ethWei / 10_000_000_000n });
    if (evmFrom) accounts.add(evmFrom);
    return { height, hash: txHash(txsBase64[i] ?? ""), ok: r.code === 0, accounts: [...accounts], transfers, deploys, meids, evmTo };
  });
}
