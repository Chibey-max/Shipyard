// Matches each new transaction against every chat's watches and writes the alert text (SIG-03).
import { explorerTx, toEvm, type Network } from "@shipyard-me/sdk";
import type { TxSummary } from "./block.ts";
import { describeWatch, formatUmec, watchKey, type Watch } from "./watch.ts";

export interface Subscription {
  /** the Telegram chat (or any other destination) to alert */
  chatId: string;
  watch: Watch;
}

export interface Alert {
  chatId: string;
  /** watchKey of the watch that fired */
  watch: string;
  height: number;
  txHash: string;
  text: string;
}

const short = (a: string) => (a.length > 16 ? `${a.slice(0, 10)}...${a.slice(-4)}` : a);

/** The lines a transaction gives for one watch, or none when it does not match. */
function linesFor(w: Watch, tx: TxSummary): string[] {
  switch (w.kind) {
    case "address": {
      if (!tx.accounts.includes(w.address)) return [];
      const lines = [`${short(w.shown ?? w.address)} in a ${tx.ok ? "transaction" : "FAILED transaction"}`];
      for (const t of tx.transfers) if (t.from === w.address || t.to === w.address) lines.push(`${t.from === w.address ? "sent" : "received"} ${formatUmec(t.umec)} ${t.from === w.address ? "to" : "from"} ${short(t.from === w.address ? t.to : t.from)}`);
      if (tx.evmTo) lines.push(`called ${short(tx.evmTo)}`);
      return lines;
    }
    case "transfers":
      return tx.ok ? tx.transfers.filter((t) => t.umec >= w.minUmec).map((t) => `${formatUmec(t.umec)} from ${short(t.from)} to ${short(t.to)}`) : [];
    case "deploys":
      return tx.ok ? tx.deploys.map((d) => (d.vm === "evm" ? `New EVM contract${d.contract ? ` ${d.contract}` : ""}${d.creator ? ` by ${short(toEvm(d.creator))}` : ""}` : `New CosmWasm contract ${d.contract ? short(d.contract) : ""}${d.codeId ? ` (code ${d.codeId})` : ""}`.trim())) : [];
    case "meid":
      return tx.ok ? tx.meids.map((m) => (m.change === "created" ? `New ME ID for ${short(m.address)}` : `ME ID of ${short(m.address)} is now ${m.status.replace(/^DID_STATUS_/, "").toLowerCase()}`)) : [];
  }
}

/** One alert per chat and watch per transaction, with an explorer link. */
export function match(subs: Subscription[], txs: TxSummary[], net: Network): Alert[] {
  const out: Alert[] = [];
  for (const tx of txs) {
    for (const s of subs) {
      const lines = linesFor(s.watch, tx);
      if (!lines.length) continue;
      out.push({
        chatId: s.chatId,
        watch: watchKey(s.watch),
        height: tx.height,
        txHash: tx.hash,
        text: [`Watch: ${describeWatch(s.watch)}`, ...lines.slice(0, 5), `Block ${tx.height}  ${explorerTx(net, tx.hash)}`].join("\n"),
      });
    }
  }
  return out;
}
