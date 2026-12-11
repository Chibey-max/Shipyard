// What a chat can watch (SIG-03), and the parser for the bot's /watch and /unwatch commands. The bot
// calls these; the worker matches them against every new block.
import { isAddressLike, mecToUmec, toMe1 } from "@shipyard-me/sdk";

export type Watch =
  /** any transaction that sends from, pays or calls this account (me1 and its 0x form are one account) */
  | { kind: "address"; address: string; shown?: string }
  /** new ME IDs and ME ID status changes */
  | { kind: "meid" }
  /** new contracts: EVM creations and CosmWasm instantiations */
  | { kind: "deploys" }
  /** MEC transfers of at least this many umec */
  | { kind: "transfers"; minUmec: bigint };

export const WATCH_HELP = [
  "/watch <me1 or 0x address>  transactions from, to or calling that account",
  "/watch meid                 new ME IDs and status changes",
  "/watch deploys              new contracts (EVM and CosmWasm)",
  "/watch transfers <MEC>      MEC transfers of at least that amount",
  "/unwatch <same arguments>   stop one; /unwatch all stops every watch",
].join("\n");

export function watchKey(w: Watch): string {
  switch (w.kind) {
    case "address":
      return `address:${w.address}`;
    case "transfers":
      return `transfers:${w.minUmec}`;
    default:
      return w.kind;
  }
}

export function describeWatch(w: Watch): string {
  switch (w.kind) {
    case "address":
      return `transactions involving ${w.shown ?? w.address}`;
    case "meid":
      return "new ME IDs and ME ID status changes";
    case "deploys":
      return "new contracts";
    case "transfers":
      return `MEC transfers of at least ${formatUmec(w.minUmec)}`;
  }
}

export function formatUmec(umec: bigint): string {
  const whole = umec / 100_000_000n;
  const frac = (umec % 100_000_000n).toString().padStart(8, "0").replace(/0+$/, "");
  return `${whole}${frac ? "." + frac : ""} MEC`;
}

/** Parses the text after /watch (or /unwatch). Returns the watch or a message to show the user. */
export function parseWatch(args: string): { watch: Watch } | { error: string } {
  const [first = "", second, ...more] = args.trim().split(/\s+/).filter(Boolean);
  const word = first.toLowerCase();
  if (!first) return { error: `What should I watch?\n${WATCH_HELP}` };
  if (more.length) return { error: `Too many words.\n${WATCH_HELP}` };
  if (word === "meid" || word === "deploys") {
    if (second) return { error: `/watch ${word} takes no amount or address.` };
    return { watch: { kind: word } };
  }
  if (word === "transfers") {
    if (!second) return { error: "Give a minimum in MEC, for example /watch transfers 100" };
    let minUmec: bigint;
    try {
      minUmec = mecToUmec(second);
    } catch {
      return { error: `Not an MEC amount: ${second}. MEC has 8 decimals, for example 0.5 or 100.` };
    }
    if (minUmec <= 0n) return { error: "The minimum must be more than 0 MEC." };
    return { watch: { kind: "transfers", minUmec } };
  }
  if (isAddressLike(first)) {
    if (second) return { error: "/watch <address> takes just the address." };
    return { watch: { kind: "address", address: toMe1(first), shown: first } };
  }
  return { error: `I can't watch "${first}".\n${WATCH_HELP}` };
}
