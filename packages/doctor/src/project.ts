import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import type { ProjectFile } from "./types.ts";

const SKIP_DIRS = new Set(["node_modules", ".git", "target", "out", "cache", "artifacts", "dist", ".next", "lib", "broadcast", "coverage"]);
const WANT = /(\.(rs|sol|ts|tsx|js|jsx|mjs|cjs|py|toml|json|ya?ml|sh)$)|(^|\/)(\.env[^/]*|Cargo\.lock|Makefile)$/;
const SKIP_FILES = /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/;
const MAX_FILES = 400;
const MAX_BYTES = 256 * 1024;

/** Reads the files Doctor checks: config, lockfiles, .env and source. Skips build output and dependencies. */
export function readProject(root: string): ProjectFile[] {
  const out: ProjectFile[] = [];
  const walk = (dir: string) => {
    let names: string[];
    try {
      names = readdirSync(dir).sort();
    } catch {
      return;
    }
    for (const name of names) {
      if (out.length >= MAX_FILES) return;
      const full = join(dir, name);
      const st = statSync(full, { throwIfNoEntry: false });
      if (!st) continue;
      if (st.isDirectory()) {
        if (!SKIP_DIRS.has(name)) walk(full);
        continue;
      }
      const rel = relative(root, full).split("\\").join("/");
      if (!WANT.test(rel) || SKIP_FILES.test(rel) || st.size > MAX_BYTES) continue;
      out.push({ path: rel, text: readFileSync(full, "utf8") });
    }
  };
  walk(root);
  return out;
}
