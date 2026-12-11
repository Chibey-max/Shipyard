// Builds the knowledge index: downloads each source repository as a tarball from GitHub, keeps the
// text files, and splits them into overlapping line windows that link back to the exact lines.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { blobUrl, keepFile, type Source } from "./sources.ts";
import { gunzip, readTar } from "./tar.ts";
import type { Chunk, Store } from "./store.ts";

export const WINDOW = 40;
export const OVERLAP = 10;

/** Splits a file into windows of WINDOW lines that overlap by OVERLAP, skipping near-empty ones. */
export function chunkFile(text: string, link: (from: number, to: number) => string, source: string, path: string): Chunk[] {
  if (text.includes("\u0000")) return [];
  const lines = text.split("\n");
  if (lines.some((l) => l.length > 2_000)) return []; // minified or data, not prose or code
  const out: Chunk[] = [];
  for (let start = 0; start < lines.length; start += WINDOW - OVERLAP) {
    const end = Math.min(lines.length, start + WINDOW);
    const body = lines.slice(start, end).join("\n");
    if (body.replace(/\s/g, "").length >= 40) out.push({ source, path, url: link(start + 1, end), text: `${path}\n${body}` });
    if (end === lines.length) break;
  }
  return out;
}

/**
 * Splits a markdown file at its "## " headings so each section (one casebook entry, one finding) is
 * its own passage with the heading in it. Long sections fall back to line windows.
 */
export function chunkMarkdown(text: string, link: (from: number, to: number) => string, source: string, path: string): Chunk[] {
  const lines = text.split("\n");
  const starts = lines.flatMap((l, i) => (/^##\s/.test(l) ? [i] : []));
  if (!starts.length) return chunkFile(text, link, source, path);
  const out: Chunk[] = [];
  const bounds = [0, ...starts, lines.length].filter((v, i, a) => i === 0 || v !== a[i - 1]);
  for (let k = 0; k < bounds.length - 1; k++) {
    const from = bounds[k]!;
    const to = bounds[k + 1]!;
    const body = lines.slice(from, to).join("\n");
    if (body.replace(/\s/g, "").length < 40) continue;
    if (to - from > WINDOW * 2) {
      const heading = lines[from]!;
      for (const c of chunkFile(body, (a, b) => link(from + a, from + b), source, path)) out.push({ ...c, text: c.text.includes(heading) ? c.text : `${path}\n${heading}\n${c.text.slice(path.length + 1)}` });
    } else out.push({ source, path, url: link(from + 1, to), text: `${path}\n${body}` });
  }
  return out;
}

export interface IngestOptions {
  fetch?: typeof fetch;
  /** the Shipyard repo root, for local sources */
  root: string;
  log?: (line: string) => void;
}

export async function ingestSource(src: Source, store: Store, opts: IngestOptions): Promise<{ files: number; chunks: number }> {
  if (src.kind === "local") {
    const text = readFileSync(join(opts.root, src.path), "utf8");
    const chunk = src.path.endsWith(".md") ? chunkMarkdown : chunkFile;
    const chunks = chunk(text, (a, b) => `${src.url}#L${a}-L${b}`, src.label, src.path);
    store.insert(chunks);
    return { files: 1, chunks: chunks.length };
  }
  const url = `https://codeload.github.com/${src.repo}/tar.gz/refs/${src.tag ? "tags" : "heads"}/${src.branch}`;
  const res = await (opts.fetch ?? fetch)(url, { headers: { "user-agent": "shipyard-doctor-index" } });
  if (!res.ok || !res.body) throw new Error(`${src.repo}: GitHub answered ${res.status}`);
  let files = 0;
  let total = 0;
  let batch: Chunk[] = [];
  // tarball paths start with "<repo>-<branch>/"
  const strip = (p: string) => p.slice(p.indexOf("/") + 1);
  const wanted = (p: string, size: number) => keepFile(p, size) && (!src.include || src.include.test(p));
  for await (const e of readTar(gunzip(res.body), (p, size) => wanted(strip(p), size))) {
    const path = strip(e.path);
    const chunks = chunkFile(e.body.toString("utf8"), (a, b) => blobUrl(src.repo, src.branch, path, a, b), src.label, path);
    if (!chunks.length) continue;
    files++;
    total += chunks.length;
    batch.push(...chunks);
    if (batch.length >= 2_000) {
      store.insert(batch);
      batch = [];
    }
  }
  store.insert(batch);
  return { files, chunks: total };
}

/** Indexes every source into an empty store. A source that fails is reported, not fatal, unless all fail. */
export async function buildIndex(sources: Source[], store: Store, opts: IngestOptions): Promise<Record<string, { files: number; chunks: number } | { error: string }>> {
  const report: Record<string, { files: number; chunks: number } | { error: string }> = {};
  for (const s of sources) {
    const name = s.kind === "repo" ? s.repo : s.path;
    try {
      report[name] = await ingestSource(s, store, opts);
      opts.log?.(`${name}: ${JSON.stringify(report[name])}`);
    } catch (e) {
      report[name] = { error: (e as Error).message };
      opts.log?.(`${name}: FAILED ${(e as Error).message}`);
    }
  }
  if (Object.values(report).every((r) => "error" in r)) throw new Error("every source failed to download");
  store.setMeta("builtAt", new Date().toISOString());
  store.setMeta("report", JSON.stringify(report));
  return report;
}
