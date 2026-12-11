import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TESTNET } from "@shipyard-me/sdk";
import type { Context, Runner } from "../src/context.ts";

export function tempDir(): string {
  return mkdtempSync(join(tmpdir(), "shipyard-cli-"));
}

/** Records every command; answers with the code from `codes` (by "cmd arg0") or 0. */
export function fakeRunner(codes: Record<string, number> = {}, onRun?: (cmd: string, args: string[], cwd: string) => void) {
  const calls: string[] = [];
  const run: Runner = async (cmd, args, { cwd }) => {
    const key = `${cmd} ${args[0] ?? ""}`.trim();
    calls.push(`${cmd} ${args.join(" ")}`);
    onRun?.(cmd, args, cwd);
    const code = codes[key] ?? 0;
    return { code, output: code ? "error: something failed in tests" : "ok" };
  };
  return { run, calls };
}

export function ctx(over: Partial<Context> = {}): Context {
  // a config file of its own, so a developer's real ~/.config/shipyard never leaks into tests
  const env = { SHIPYARD_CONFIG: join(tempDir(), "config.json") };
  return { net: TESTNET, cwd: tempDir(), run: fakeRunner().run, confirm: null, log: () => {}, ...over, env: { ...env, ...over.env } };
}

export function mockFetch(routes: Record<string, unknown | ((u: URL) => Response)>): typeof fetch {
  return (async (input: string | URL) => {
    const url = new URL(String(input));
    for (const [prefix, answer] of Object.entries(routes)) {
      if ((url.pathname + url.search).startsWith(prefix)) {
        return typeof answer === "function" ? (answer as (u: URL) => Response)(url) : Response.json(answer);
      }
    }
    return Response.json({ code: 5, message: "Not Found" }, { status: 404 });
  }) as typeof fetch;
}
