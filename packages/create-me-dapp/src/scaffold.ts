import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Language, Template } from "./catalogue.ts";
import { envExample, gitignore, readme, type DocContext } from "./docs.ts";
import { planRust } from "./rust.ts";
import { libraryVersions, planSolidity } from "./solidity.ts";
import type { FilePlan, Sources } from "./source.ts";

export const NAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/;

export interface ScaffoldOptions {
  name: string;
  template: Template;
  language: Language;
}

export interface Plan {
  files: FilePlan;
  /** Rust package name, for Rust projects */
  crate?: string;
}

/** Every file of the new project, in memory. Nothing is written. */
export function plan(opts: ScaffoldOptions, sources: Sources): Plan {
  const { template: t, language } = opts;
  if (!t.languages.includes(language)) throw new Error(`${t.id} comes in ${t.languages.join(" and ")}, not ${language}`);
  const files: FilePlan = new Map();
  const doc: DocContext = { project: opts.name, template: t, language };
  if (language === "solidity") {
    planSolidity(sources.root, t.solidity!, files);
    doc.libs = libraryVersions(sources.root);
  } else {
    doc.crate = planRust(sources.root, t.rust!, opts.name, files);
  }
  files.set("README.md", readme(doc));
  files.set(".env.example", envExample(doc));
  files.set(".gitignore", gitignore(language));
  return { files: new Map([...files].sort(([a], [b]) => (a < b ? -1 : 1))), ...(doc.crate ? { crate: doc.crate } : {}) };
}

/** Refuses a folder that exists and has anything in it. */
export function checkTarget(target: string): void {
  if (existsSync(target) && readdirSync(target).length > 0) {
    throw new Error(`${target} already exists and is not empty`);
  }
}

export function write(target: string, files: FilePlan): void {
  checkTarget(target);
  for (const [rel, content] of files) {
    const p = join(target, ...rel.split("/"));
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, content);
  }
}
