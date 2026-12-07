import { TESTNET, network, type Fetch, type Network } from "@shipyard-me/sdk";
import { spawn } from "node:child_process";

/** Runs a program and streams its output; returns the exit code. Injected so tests can fake it. */
export type Runner = (cmd: string, args: string[], opts: { cwd: string; env?: NodeJS.ProcessEnv }) => Promise<{ code: number; output: string }>;

export interface Context {
  net: Network;
  cwd: string;
  env: NodeJS.ProcessEnv;
  fetch?: Fetch;
  run: Runner;
  /** asks a yes/no question; null when there is no terminal to ask on */
  confirm: ((question: string) => Promise<boolean>) | null;
  /** progress lines go to stderr so --json output stays clean */
  log: (line: string) => void;
}

export const defaultRunner: Runner = (cmd, args, { cwd, env }) =>
  new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, env: env ?? process.env, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    const tee = (chunk: Buffer) => {
      output += chunk.toString();
      process.stderr.write(chunk);
    };
    child.stdout.on("data", tee);
    child.stderr.on("data", tee);
    child.on("error", (e) => resolve({ code: 127, output: `${cmd}: ${e.message}` }));
    child.on("close", (code) => resolve({ code: code ?? 1, output }));
  });

export function defaultContext(over: Partial<Context> = {}): Context {
  return {
    net: network(process.env.SHIPYARD_NETWORK ?? TESTNET.name),
    cwd: process.cwd(),
    env: process.env,
    run: defaultRunner,
    confirm: null,
    log: (l) => process.stderr.write(l + "\n"),
    ...over,
  };
}

/** A failure the user can act on. `hint` is shown under the message. */
export class CliError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly hint?: string,
  ) {
    super(message);
  }
}
