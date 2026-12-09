import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Where the template sources live. A published package carries them in `templates/` (copied by
 * scripts/bundle.ts); inside the Shipyard repo they are read straight from the repo root.
 * Both have the same layout: Cargo.toml, Cargo.lock, rust-toolchain.toml, .cargo/ and contracts/.
 */
export interface Sources {
  root: string;
  bundled: boolean;
}

/** A project before it is written: relative path (with /) to file contents. */
export type FilePlan = Map<string, string | Buffer>;

const PACKAGE_ROOT = fileURLToPath(new URL("..", import.meta.url));

export function findSources(packageRoot = PACKAGE_ROOT): Sources {
  // Only the repo checkout has src/: there the live contracts win over any templates/ left by a pack.
  if (existsSync(join(packageRoot, "src", "main.ts"))) {
    const repo = resolve(packageRoot, "..", "..");
    if (existsSync(join(repo, "contracts", "solidity", "foundry.toml"))) return { root: repo, bundled: false };
  }
  const bundled = join(packageRoot, "templates");
  if (existsSync(join(bundled, "contracts"))) return { root: bundled, bundled: true };
  throw new Error(`template sources not found under ${packageRoot}`);
}

export function readText(root: string, rel: string): string {
  const p = join(root, ...rel.split("/"));
  if (!existsSync(p)) throw new Error(`missing template source: ${rel}`);
  return readFileSync(p, "utf8");
}

/** Every file under a folder, as paths relative to `root` with /. Skips build output. */
export function listFiles(root: string, rel: string): string[] {
  const dir = join(root, ...rel.split("/"));
  if (!existsSync(dir)) throw new Error(`missing template source: ${rel}`);
  const out: string[] = [];
  for (const entry of readdirSync(dir).sort()) {
    if (entry === "target" || entry === "node_modules" || entry === ".git") continue;
    const child = `${rel}/${entry}`;
    if (statSync(join(dir, entry)).isDirectory()) out.push(...listFiles(root, child));
    else out.push(child);
  }
  return out;
}
