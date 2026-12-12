// Turns an error message into a full-text query and decides whether the hits are strong enough to
// answer from. Thin hits mean "not sure" without spending any AI budget (DOC-04, DOC-05).
import type { Hit, Store } from "./store.ts";

const STOP = new Set(
  `the and for with that this from have has had not but are was were been being into onto your you our its it's can't cannot could would should will
  error errors failed failure fail unable invalid when then than there their what which while where who whom why how all any each some such only own
  same other more most very just also too out off over under again further once here both few nor yes get got set use used using one two three
  true false null undefined none new code message msg value values type types data info line file files stack trace caused cause expected got
  http https www com org net json rpc api call calls request response status desc unknown execute executing index
  metaearth hub github openmetaearth cosmos sdk keeper module modules msg msgs tx txs`.split(/\s+/),
);

/** Distinct search terms from an error: identifiers, words and quoted phrases. Hashes and numbers are dropped. */
export function terms(text: string, max = 24): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (t: string) => {
    const k = t.toLowerCase();
    if (k.length < 3 || STOP.has(k) || seen.has(k)) return;
    if (/^(0x)?[0-9a-f]{16,}$/i.test(k) || /^\d+$/.test(k) || /^me1[0-9a-z]{30,}$/.test(k)) return;
    seen.add(k);
    out.push(t);
  };
  // a 4-byte 0x value is a Solidity error selector, which names the error; longer hex is noise
  for (const m of text.matchAll(/\b0x[0-9a-fA-F]{8}\b/g)) add(m[0].toLowerCase());
  const clean = text.replace(/\b0x[0-9a-fA-F]+\b/g, " ").replace(/\b[0-9a-fA-F]{16,}\b/g, " ").replace(/\bme1[0-9a-z]{30,}\b/g, " ");
  for (const m of clean.matchAll(/[A-Za-z_][A-Za-z0-9_]*/g)) {
    // split camelCase and snake_case too, but keep the whole identifier first
    add(m[0]);
    for (const part of m[0].split(/_|(?<=[a-z])(?=[A-Z])/)) add(part);
    if (out.length >= max) break;
  }
  return out.slice(0, max);
}

/** An FTS5 query that ranks chunks by how many of the terms they share (bm25 over OR). */
export function ftsQuery(ts: string[]): string {
  return ts.map((t) => `"${t.replace(/"/g, "")}"`).join(" OR ");
}

export interface Retrieval {
  terms: string[];
  hits: (Hit & { matched: number })[];
  /** false when the best passages share too little with the error to answer from */
  strong: boolean;
}

/** Labels of Shipyard's own sources start with this. */
export const SHIPYARD_SOURCE = "Shipyard";

/** Hits must share at least this many distinct terms with the error to count. */
export const MIN_MATCHED = 3;

export function retrieve(store: Store, text: string, limit = 8): Retrieval {
  const ts = terms(text);
  if (!ts.length) return { terms: ts, hits: [], strong: false };
  const lower = ts.map((t) => t.toLowerCase());
  const score = (h: Hit) => {
    const body = h.text.toLowerCase();
    // an error selector names one error exactly, so it outweighs several shared words
    return { ...h, matched: lower.reduce((n, t) => n + (body.includes(t) ? (t.startsWith("0x") ? 5 : 1) : 0), 0) };
  };
  const hits = store
    .search(ftsQuery(ts), limit * 3)
    .map(score)
    .filter((h) => h.matched >= Math.min(MIN_MATCHED, Math.max(2, ts.length - 1), ts.length))
    .sort((a, b) => b.matched - a.matched || a.rank - b.rank)
    .slice(0, limit);
  // Shipyard's casebook and findings are written for exactly these errors, but a short entry shares
  // fewer words with a long error than big source files do. Its best entry goes first when it shares
  // at least two terms, so the model always sees the verified fix.
  const book = store
    .search(ftsQuery(ts), 5, SHIPYARD_SOURCE)
    .map(score)
    .sort((a, b) => b.matched - a.matched || a.rank - b.rank)[0];
  if (book && book.matched >= Math.min(2, ts.length) && !hits.some((h) => h.url === book.url)) {
    hits.unshift(book);
    if (hits.length > limit) hits.pop();
  } else if (book) {
    const i = hits.findIndex((h) => h.url === book.url);
    if (i > 0) hits.unshift(...hits.splice(i, 1));
  }
  // a casebook entry is written for one error, so three shared terms are enough to answer from it
  // ("Error parsing into type escrow::msg::ExecuteMsg: unknown variant `relase`", live Dec 12)
  const casebookLed = hits[0] !== undefined && /doctor-casebook\.md/.test(hits[0].url) && hits[0].matched >= Math.min(3, ts.length);
  return { terms: ts, hits, strong: hits.length >= 2 || casebookLed || (hits.length === 1 && hits[0]!.matched >= Math.min(5, ts.length)) };
}
