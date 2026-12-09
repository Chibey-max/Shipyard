import { RUST_KIT, type RustTemplate } from "./catalogue.ts";
import { listFiles, readText, type FilePlan } from "./source.ts";

const CW = "contracts/cosmwasm";
/** Where the ME ID Kit goes in a Rust project, until it is on crates.io. */
export const KIT_DIR = "vendor/shipyard-me-id";

interface Workspace {
  package: Map<string, string>;
  dependencies: Map<string, string>;
  /** The [profile.release] table as written, comments included */
  profile: string;
}

/** The parts of the repo's root Cargo.toml a standalone project needs. */
export function readWorkspace(cargoToml: string): Workspace {
  const ws: Workspace = { package: new Map(), dependencies: new Map(), profile: "" };
  let section = "";
  const profile: string[] = [];
  for (const line of cargoToml.split("\n")) {
    const header = /^\[([^\]]+)\]\s*$/.exec(line);
    if (header) {
      section = header[1]!;
      continue;
    }
    if (section === "profile.release") {
      profile.push(line);
      continue;
    }
    const kv = /^([\w-]+)\s*=\s*(.+?)\s*$/.exec(line);
    if (!kv) continue;
    if (section === "workspace.package") ws.package.set(kv[1]!, kv[2]!);
    if (section === "workspace.dependencies") ws.dependencies.set(kv[1]!, kv[2]!);
  }
  ws.profile = profile.join("\n").trim();
  return ws;
}

/** Turns `{ workspace = true, extra }` into the workspace's spec plus `extra`. */
function inlineDependency(spec: string, extra: string | undefined): string {
  if (!extra) return spec;
  if (spec.startsWith("{")) return `${spec.replace(/\s*\}$/, "")}, ${extra} }`;
  return `{ version = ${spec}, ${extra} }`;
}

export interface ManifestOptions {
  /** New package name; keep the original when absent */
  name?: string;
  /** Path to the kit from this manifest's folder */
  kitPath?: string;
  /** Leave out these inherited keys instead of filling them in */
  drop?: string[];
}

/** A member's Cargo.toml with every `workspace = true` filled in, so it builds on its own. */
export function standaloneManifest(manifest: string, ws: Workspace, opts: ManifestOptions = {}): string {
  let section = "";
  const out: string[] = [];
  for (const line of manifest.split("\n")) {
    const header = /^\[([^\]]+)\]\s*$/.exec(line);
    if (header) section = header[1]!;
    const inherited = /^([\w-]+)\.workspace\s*=\s*true\s*$/.exec(line);
    if (inherited) {
      const key = inherited[1]!;
      if (opts.drop?.includes(key)) continue;
      const value = ws.package.get(key);
      if (value === undefined) throw new Error(`workspace.package has no ${key}`);
      out.push(`${key} = ${value}`);
      continue;
    }
    const dep = /^([\w-]+)\s*=\s*\{\s*workspace\s*=\s*true\s*(?:,\s*(.*?))?\s*\}\s*$/.exec(line);
    if (dep) {
      const spec = ws.dependencies.get(dep[1]!);
      if (spec === undefined) throw new Error(`workspace.dependencies has no ${dep[1]}`);
      out.push(`${dep[1]} = ${inlineDependency(spec, dep[2])}`);
      continue;
    }
    if (section === "package" && opts.name && /^name\s*=/.test(line)) {
      out.push(`name = "${opts.name}"`);
      continue;
    }
    out.push(opts.kitPath ? line.replace(/path\s*=\s*"\.\.\/me-id"/, `path = "${opts.kitPath}"`) : line);
  }
  const text = out.join("\n");
  if (/workspace\s*=\s*true/.test(text)) throw new Error("a workspace = true entry was left unresolved");
  return text;
}

const RUST_KEYWORDS = new Set(
  "as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self static struct super trait true type unsafe use where while abstract become box do final macro override priv try typeof unsized virtual yield".split(" "),
);
const BUILTIN_CRATES = new Set(["std", "core", "alloc", "test", "proc_macro"]);

/** The package name for a project: the folder name, prefixed with `me-` when Cargo or rustc would refuse it. */
export function crateName(project: string, dependencies: string[]): string {
  const snake = project.replace(/-/g, "_");
  const clash = dependencies.some((d) => d.replace(/-/g, "_") === snake);
  if (!/^[a-z]/.test(project) || RUST_KEYWORDS.has(snake) || BUILTIN_CRATES.has(snake) || clash) return `me-${project}`;
  return project;
}

interface LockPackage {
  name: string;
  version: string;
  source: string | null;
  dependencies: string[];
  text: string;
}

function parseLock(lock: string): { header: string; packages: LockPackage[] } {
  const [header = "", ...blocks] = lock.split(/^\[\[package\]\]\n/m);
  const packages = blocks.map((b) => {
    const text = b.trimEnd();
    const deps = /^dependencies = \[\n([\s\S]*?)^\]/m.exec(text)?.[1] ?? "";
    return {
      name: /^name = "([^"]+)"/m.exec(text)![1]!,
      version: /^version = "([^"]+)"/m.exec(text)![1]!,
      source: /^source = "([^"]+)"/m.exec(text)?.[1] ?? null,
      dependencies: [...deps.matchAll(/"([^"]+)"/g)].map((m) => m[1]!),
      text,
    };
  });
  return { header, packages };
}

/**
 * Cargo.lock for a project made of some of the repo's workspace members: keeps every package
 * they reach, drops the rest, renames members, and sorts like Cargo so `--locked` passes.
 * This carries the repo's pins (zeroize 1.8.1, base64ct 1.6.0) into the project.
 */
export function pruneLock(lock: string, keep: Record<string, string>): string {
  const { header, packages } = parseLock(lock);
  const byName = new Map<string, LockPackage[]>();
  for (const p of packages) byName.set(p.name, [...(byName.get(p.name) ?? []), p]);
  const reached = new Set<LockPackage>();
  const queue: LockPackage[] = [];
  for (const name of Object.keys(keep)) {
    const p = packages.find((x) => x.name === name && x.source === null);
    if (!p) throw new Error(`Cargo.lock has no workspace package ${name}`);
    queue.push(p);
  }
  while (queue.length) {
    const p = queue.shift()!;
    if (reached.has(p)) continue;
    reached.add(p);
    for (const dep of p.dependencies) {
      const [name, version] = dep.split(" ");
      const candidates = byName.get(name!) ?? [];
      const hit = version ? candidates.find((c) => c.version === version) : candidates[0];
      if (!hit) throw new Error(`Cargo.lock: ${p.name} needs ${dep}, which is not in the file`);
      queue.push(hit);
    }
  }
  const renamed = packages
    .filter((p) => reached.has(p))
    .map((p) => {
      const name = p.source === null ? (keep[p.name] ?? p.name) : p.name;
      return { ...p, name, text: p.text.replace(/^name = "[^"]+"/m, `name = "${name}"`) };
    });
  // Cargo orders by name, then version; the file is already in version order within a name.
  const sorted = renamed.map((p, i) => ({ p, i })).sort((a, b) => (a.p.name < b.p.name ? -1 : a.p.name > b.p.name ? 1 : a.i - b.i));
  return header + sorted.map(({ p }) => `[[package]]\n${p.text}\n`).join("\n");
}

const CARGO_CONFIG_NOTE = "# Its own workspace: Cargo stops here instead of looking for one in parent folders.";

/** The files a Rust project needs: the template crate at the root, the kit in vendor/, the repo's pins. */
export function planRust(root: string, t: RustTemplate, project: string, plan: FilePlan): string {
  const ws = readWorkspace(readText(root, "Cargo.toml"));
  const manifest = readText(root, `${CW}/${t.crate}/Cargo.toml`);
  const deps = [...manifest.matchAll(/^([\w-]+)\s*=/gm)].map((m) => m[1]!).filter((d) => ws.dependencies.has(d) || d === RUST_KIT.crate);
  const name = crateName(project, deps);

  const rootManifest = standaloneManifest(manifest, ws, { name, kitPath: KIT_DIR, drop: ["repository", "license"] });
  const profile = `[profile.release]\n${ws.profile}`;
  plan.set("Cargo.toml", `${rootManifest.trimEnd()}\n\n${CARGO_CONFIG_NOTE}\n[workspace]\nresolver = "2"\n\n${profile}\n`);

  for (const file of listFiles(root, `${CW}/${t.crate}/src`)) {
    plan.set(file.slice(`${CW}/${t.crate}/`.length), readText(root, file));
  }

  const kit = `${CW}/${RUST_KIT.folder}`;
  plan.set(`${KIT_DIR}/Cargo.toml`, `${standaloneManifest(readText(root, `${kit}/Cargo.toml`), ws).trimEnd()}\n`);
  for (const file of listFiles(root, kit)) {
    const rel = file.slice(kit.length + 1);
    if (rel !== "Cargo.toml") plan.set(`${KIT_DIR}/${rel}`, readText(root, file));
  }

  plan.set("Cargo.lock", pruneLock(readText(root, "Cargo.lock"), { [t.crate]: name, [RUST_KIT.crate]: RUST_KIT.crate }));
  plan.set("rust-toolchain.toml", readText(root, "rust-toolchain.toml"));
  plan.set(".cargo/config.toml", readText(root, ".cargo/config.toml"));
  return name;
}
