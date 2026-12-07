import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { CliError } from "./context.ts";

export type ProjectKind = "foundry" | "cosmwasm";

export interface Project {
  kind: ProjectKind;
  root: string;
}

/** A Foundry project (foundry.toml) or a CosmWasm project (Cargo.toml using cosmwasm-std). */
export function detectProject(cwd: string): Project {
  if (existsSync(join(cwd, "foundry.toml"))) return { kind: "foundry", root: cwd };
  const cargo = join(cwd, "Cargo.toml");
  if (existsSync(cargo)) {
    const toml = readFileSync(cargo, "utf8");
    if (toml.includes("cosmwasm-std") || toml.includes("[workspace]")) return { kind: "cosmwasm", root: cwd };
  }
  throw new CliError("no Foundry or CosmWasm project here", "NO_PROJECT", "Run this in a folder with foundry.toml or Cargo.toml, or create one with: npx create-me-dapp my-app");
}

/** Built Foundry artifact for a contract name (out/<File>.sol/<Name>.json). */
export function foundryArtifact(root: string, name: string): { abi: unknown[]; bytecode: string; path: string } {
  const out = join(root, "out");
  if (!existsSync(out)) throw new CliError("no build output; run shipyard compile", "NOT_BUILT");
  for (const dir of readdirSync(out)) {
    const p = join(out, dir, `${name}.json`);
    if (dir.endsWith(".sol") && existsSync(p)) {
      const j = JSON.parse(readFileSync(p, "utf8"));
      const bytecode = j.bytecode?.object ?? j.bytecode;
      if (!bytecode || bytecode === "0x") throw new CliError(`${name} has no bytecode (abstract or an interface?)`, "NOT_DEPLOYABLE");
      return { abi: j.abi, bytecode, path: p };
    }
  }
  throw new CliError(`contract ${name} not found in out/`, "NO_CONTRACT", "Pass --contract with the contract name, for example --contract OneHumanOneVotePoll");
}

/** Optimized wasm files in artifacts/. */
export function wasmArtifacts(root: string): { name: string; path: string; bytes: number }[] {
  const dir = join(root, "artifacts");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".wasm"))
    .map((f) => ({ name: f.replace(/\.wasm$/, ""), path: join(dir, f), bytes: statSync(join(dir, f)).size }));
}
