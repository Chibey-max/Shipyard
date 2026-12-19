// Builds data/index.sqlite from ME's repos (DOC-02). The Vercel deploy ships its output, and the nightly
// GitHub Actions job triggers a deploy, so the index is rebuilt from GitHub every night.
//   pnpm --filter @shipyard-me/doctor-api build-index [out-file]
import { mkdirSync, renameSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildIndex } from "../src/ingest.ts";
import { SOURCES } from "../src/sources.ts";
import { Store } from "../src/store.ts";

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(process.argv[2] ?? resolve(here, "../data/index.sqlite"));
const tmp = `${out}.building`;
mkdirSync(dirname(out), { recursive: true });
rmSync(tmp, { force: true });

const started = Date.now();
const store = new Store(tmp);
const report = await buildIndex(SOURCES, store, { root: resolve(here, "../../.."), log: (l) => console.log(l) });
const stats = store.stats();
store.db.exec("insert into chunks(chunks) values('optimize')");
store.close();
renameSync(tmp, out);
console.log(JSON.stringify({ out, seconds: Math.round((Date.now() - started) / 1000), ...stats, failed: Object.keys(report).filter((k) => "error" in report[k]!) }));
