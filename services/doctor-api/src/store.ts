// The knowledge index (DOC-02) and the answer cache (DOC-05) in one SQLite file, using the SQLite that
// ships with Node 22 and its FTS5 full-text search. No database service to run or pay for.
import { DatabaseSync } from "node:sqlite";

export interface Chunk {
  /** source label, for example "me-hub" */
  source: string;
  /** file path inside the source */
  path: string;
  /** GitHub link to the exact lines */
  url: string;
  text: string;
}

export interface Hit extends Chunk {
  /** bm25 rank: lower is better */
  rank: number;
}

export interface IndexStats {
  chunks: number;
  files: number;
  sources: Record<string, number>;
  builtAt: string | null;
}

export class Store {
  readonly db: DatabaseSync;

  constructor(file = ":memory:", opts: { readOnly?: boolean } = {}) {
    this.db = new DatabaseSync(file, { readOnly: opts.readOnly ?? false });
    if (!opts.readOnly) {
      this.db.exec(`
        create virtual table if not exists chunks using fts5(source unindexed, path, url unindexed, text, tokenize = 'porter unicode61');
        create table if not exists meta (key text primary key, value text not null);
        create table if not exists cache (key text primary key, answer text not null, at integer not null);
      `);
    }
  }

  insert(chunks: Chunk[]): void {
    const st = this.db.prepare("insert into chunks (source, path, url, text) values (?, ?, ?, ?)");
    this.db.exec("begin");
    try {
      for (const c of chunks) st.run(c.source, c.path, c.url, c.text);
      this.db.exec("commit");
    } catch (e) {
      this.db.exec("rollback");
      throw e;
    }
  }

  setMeta(key: string, value: string): void {
    this.db.prepare("insert into meta (key, value) values (?, ?) on conflict(key) do update set value = excluded.value").run(key, value);
  }

  meta(key: string): string | null {
    const r = this.db.prepare("select value from meta where key = ?").get(key) as { value: string } | undefined;
    return r?.value ?? null;
  }

  /** Full-text search. `query` is an FTS5 expression. */
  search(query: string, limit = 8, sourcePrefix?: string): Hit[] {
    if (!query) return [];
    const only = sourcePrefix ? "and source like ? " : "";
    const args: (string | number)[] = sourcePrefix ? [query, `${sourcePrefix}%`, limit] : [query, limit];
    return this.db
      .prepare(`select source, path, url, text, bm25(chunks, 0, 2, 0, 1) as rank from chunks where chunks match ? ${only}order by rank limit ?`)
      .all(...args) as unknown as Hit[];
  }

  /**
   * True when an indexed CLI source (a cobra command under client/cli) defines a command named
   * `name`, so an answer may tell the developer to run `med ... <name>`.
   */
  hasCliCommand(name: string): boolean {
    if (!/^[a-z][a-z0-9-]*$/.test(name)) return false;
    const phrase = `"${name.split("-").join(" ")}"`;
    const use = new RegExp(`Use:\\s*"${name}(\\s|")`);
    const rows = this.db.prepare("select path, text from chunks where chunks match ? limit 200").all(`use ${phrase}`) as { path: string; text: string }[];
    return rows.some((r) => /client\/cli\//.test(r.path) && use.test(r.text));
  }

  stats(): IndexStats {
    const chunks = (this.db.prepare("select count(*) as n from chunks").get() as { n: number }).n;
    const rows = this.db.prepare("select source, count(distinct path) as n from chunks group by source").all() as { source: string; n: number }[];
    const sources = Object.fromEntries(rows.map((r) => [r.source, r.n]));
    return { chunks, files: rows.reduce((a, r) => a + r.n, 0), sources, builtAt: this.meta("builtAt") };
  }

  cached(key: string, maxAgeMs: number, now = Date.now()): string | null {
    const r = this.db.prepare("select answer, at from cache where key = ?").get(key) as { answer: string; at: number } | undefined;
    return r && now - r.at <= maxAgeMs ? r.answer : null;
  }

  cache(key: string, answer: string, now = Date.now()): void {
    this.db.prepare("insert into cache (key, answer, at) values (?, ?, ?) on conflict(key) do update set answer = excluded.answer, at = excluded.at").run(key, answer, now);
  }

  close(): void {
    this.db.close();
  }
}
