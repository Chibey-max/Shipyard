import { mkdirSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { CliError, type Context } from "../context.ts";
import type { Output } from "../output.ts";
import { detectProject, wasmArtifacts } from "../project.ts";

/** wasmd's default upload limit. */
export const MAX_WASM_BYTES = 800 * 1024;

/** shipyard compile */
export async function compile(ctx: Context): Promise<Output> {
  const p = detectProject(ctx.cwd);
  if (p.kind === "foundry") {
    const r = await ctx.run("forge", ["build"], { cwd: p.root });
    if (r.code !== 0) throw new CliError("forge build failed", "BUILD_FAILED", doctorHint(r.output));
    return { json: { kind: p.kind, ok: true }, text: "Compiled with forge build. Artifacts in out/." };
  }
  const r = await ctx.run("cargo", ["build", "--release", "--lib", "--target", "wasm32-unknown-unknown"], { cwd: p.root });
  if (r.code !== 0) throw new CliError("cargo build failed", "BUILD_FAILED", doctorHint(r.output));
  const rel = join(p.root, "target", "wasm32-unknown-unknown", "release");
  const built = readdirSync(rel).filter((f) => f.endsWith(".wasm"));
  if (built.length === 0) throw new CliError("no .wasm produced; is crate-type cdylib set?", "BUILD_FAILED");
  mkdirSync(join(p.root, "artifacts"), { recursive: true });
  for (const f of built) {
    // ME Hub's wasmvm rejects sign-extension opcodes: lower them (Doctor rule SIGNEXT).
    // Strip debug info too: std for wasm32 carries about 1.4 MB of it, over the upload limit.
    const o = await ctx.run("npx", ["-y", "-p", "binaryen@116", "wasm-opt", "-Oz", "--signext-lowering", "--strip-debug", join(rel, f), "-o", join(p.root, "artifacts", basename(f))], { cwd: p.root });
    if (o.code !== 0) throw new CliError(`wasm-opt failed for ${f}`, "BUILD_FAILED", "ME needs wasm-opt -Oz --signext-lowering (npm binaryen).");
  }
  const files = wasmArtifacts(p.root).filter((a) => built.includes(`${a.name}.wasm`));
  const big = files.filter((f) => f.bytes > MAX_WASM_BYTES);
  // ME's runtime rejects any wasm with a float instruction (Doctor rule FLOAT_OPS).
  const floats: string[] = [];
  for (const f of files) {
    const t = await ctx.run("npx", ["-y", "-p", "binaryen@116", "wasm-opt", "--print", f.path], { cwd: p.root });
    if (t.code === 0 && /\((f32|f64)\./.test(t.output)) floats.push(f.name);
  }
  const ok = big.length === 0 && floats.length === 0;
  const lines = ["Compiled and optimized (wasm-opt -Oz --signext-lowering):", ...files.map((f) => `  artifacts/${f.name}.wasm  ${(f.bytes / 1024).toFixed(0)} KB`)];
  if (big.length) lines.push(`Too large to upload (over 800 KB): ${big.map((b) => b.name).join(", ")}`);
  if (floats.length) lines.push(`Has float instructions, which ME rejects: ${floats.join(", ")}. Run: shipyard doctor "Float operator detected"`);
  return { json: { kind: p.kind, ok, artifacts: files.map((f) => ({ name: f.name, bytes: statSync(f.path).size, floats: floats.includes(f.name) })) }, text: lines.join("\n"), ok };
}

/** shipyard test */
export async function test(ctx: Context): Promise<Output> {
  const p = detectProject(ctx.cwd);
  const [cmd, args] = p.kind === "foundry" ? ["forge", ["test"]] : ["cargo", ["test"]];
  const r = await ctx.run(cmd as string, args as string[], { cwd: p.root });
  const ok = r.code === 0;
  return {
    json: { kind: p.kind, ok, command: `${cmd} ${(args as string[]).join(" ")}` },
    text: ok ? "All tests passed." : `Tests failed.\n${doctorHint(r.output) ?? ""}`.trim(),
    ok,
  };
}

/** Points at Doctor with the first error line of a tool's output. */
export function doctorHint(output: string): string | undefined {
  const line = output.split("\n").find((l) => /error|failed|revert/i.test(l));
  return line ? `Ask Doctor: shipyard doctor "${line.trim().slice(0, 160).replace(/"/g, "'")}"` : undefined;
}
