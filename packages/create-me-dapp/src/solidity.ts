import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { TESTNET, type SolidityTemplate } from "./catalogue.ts";
import { readText, type FilePlan } from "./source.ts";

const SOL = "contracts/solidity";

/** `import ... "path"` in all its forms. The path is group 1. */
const IMPORT = /\bimport\s+(?:[^;"']*?\s+from\s+)?["']([^"']+)["']/g;
/** Strings are matched first so a // or /* inside one is not taken for a comment. */
const COMMENT_OR_STRING = /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;

export function stripComments(code: string): string {
  return code.replace(COMMENT_OR_STRING, (m, str: string | undefined) => str ?? (m.startsWith("/*") ? m.replace(/[^\n]/g, " ") : ""));
}

export function importsOf(code: string): string[] {
  return [...stripComments(code).matchAll(IMPORT)].map((m) => m[1]!);
}

/** Remappings from foundry.toml, longest prefix first. */
export function remappingsOf(foundryToml: string): [string, string][] {
  const block = /remappings\s*=\s*\[([\s\S]*?)\]/.exec(foundryToml)?.[1] ?? "";
  return [...block.matchAll(/"([^"=]+)=([^"]+)"/g)]
    .map((m) => [m[1]!, m[2]!] as [string, string])
    .sort((a, b) => b[0].length - a[0].length);
}

/** Resolves an import seen in `from` (both relative to contracts/solidity) to a file there. */
export function resolveImport(from: string, spec: string, remaps: [string, string][]): string {
  if (spec.startsWith(".")) return posix.normalize(posix.join(posix.dirname(from), spec));
  const hit = remaps.find(([prefix]) => spec.startsWith(prefix));
  return hit ? posix.normalize(hit[1] + spec.slice(hit[0].length)) : spec;
}

/** Every file the entry files need, following imports through src/, test/ and lib/. */
export function importClosure(root: string, entries: string[]): string[] {
  const remaps = remappingsOf(readText(root, `${SOL}/foundry.toml`));
  const seen = new Set<string>();
  const queue = [...entries];
  while (queue.length) {
    const file = queue.shift()!;
    if (seen.has(file)) continue;
    const abs = join(root, SOL, ...file.split("/"));
    if (!existsSync(abs)) {
      const hint = file.startsWith("lib/") ? " (run: git submodule update --init)" : "";
      throw new Error(`missing Solidity source ${file}${hint}`);
    }
    seen.add(file);
    for (const spec of importsOf(readFileSync(abs, "utf8"))) queue.push(resolveImport(file, spec, remaps));
  }
  return [...seen].sort();
}

/**
 * Where a file of contracts/solidity goes in the new project: the template contract at the top of
 * src/, the ME ID Kit in src/me-id/, tests and libraries where they were.
 */
export function projectPath(file: string): string {
  if (file.startsWith("src/templates/")) return `src/${file.slice("src/templates/".length)}`;
  if (file.startsWith("src/")) return `src/me-id/${file.slice("src/".length)}`;
  return file;
}

/** Rewrites relative imports in a moved file so they point at the moved targets. */
export function rewriteImports(code: string, from: string, remaps: [string, string][]): string {
  const to = projectPath(from);
  return code.replace(IMPORT, (stmt, spec: string) => {
    if (!spec.startsWith(".")) return stmt;
    const target = projectPath(resolveImport(from, spec, remaps));
    let rel = posix.relative(posix.dirname(to), target);
    if (!rel.startsWith(".")) rel = `./${rel}`;
    return stmt.replace(`"${spec}"`, `"${rel}"`).replace(`'${spec}'`, `'${rel}'`);
  });
}

/** foundry.toml for the project: the repo's settings, minus repo-only bits, plus the testnet RPC. */
export function projectFoundryToml(source: string, hasVectors: boolean): string {
  const lines = source
    .split("\n")
    .filter((l) => hasVectors || !l.startsWith("fs_permissions"))
    .map((l) => (l.startsWith("#") && l.includes("docs/") ? "# ME testnet's EVM rejects PUSH0 (Shanghai), so contracts compile for Paris." : l));
  let toml = lines.join("\n").trimEnd();
  if (!toml.includes("[rpc_endpoints]")) {
    toml += `\n\n[rpc_endpoints]\n# cast call <address> "fn()" --rpc-url me_testnet\nme_testnet = "${TESTNET.evmRpc}"`;
  }
  return `${toml}\n`;
}

/** Library versions, for the README. */
export function libraryVersions(root: string): Record<string, string> {
  const out: Record<string, string> = {};
  const lib = join(root, SOL, "lib");
  if (!existsSync(lib)) return out;
  for (const name of readdirSync(lib)) {
    const pkg = join(lib, name, "package.json");
    if (existsSync(pkg)) out[name] = String(JSON.parse(readFileSync(pkg, "utf8")).version ?? "");
  }
  return out;
}

/** License files at the top of each library the project uses. */
function libraryLicenses(root: string, files: string[]): string[] {
  const libs = new Set(files.filter((f) => f.startsWith("lib/")).map((f) => f.split("/").slice(0, 2).join("/")));
  const out: string[] = [];
  for (const lib of libs) {
    for (const f of readdirSync(join(root, SOL, ...lib.split("/")))) if (/^(LICENSE|COPYING)/i.test(f)) out.push(`${lib}/${f}`);
  }
  return out;
}

/** The files a Solidity project needs: the template, its tests, the kit and the library files they import. */
export function solidityFiles(root: string, t: SolidityTemplate): string[] {
  const closure = importClosure(root, [t.source, ...t.tests]);
  return [...closure, ...libraryLicenses(root, closure)].sort();
}

export function planSolidity(root: string, t: SolidityTemplate, plan: FilePlan): void {
  const toml = readText(root, `${SOL}/foundry.toml`);
  const remaps = remappingsOf(toml);
  const files = solidityFiles(root, t);
  for (const file of files) {
    const dest = projectPath(file);
    if (file.startsWith("lib/")) {
      plan.set(dest, readFileSync(join(root, SOL, ...file.split("/"))));
    } else {
      plan.set(dest, rewriteImports(readText(root, `${SOL}/${file}`), file, remaps));
    }
  }
  plan.set("foundry.toml", projectFoundryToml(toml, files.some((f) => f.startsWith("test/vectors/"))));
}
