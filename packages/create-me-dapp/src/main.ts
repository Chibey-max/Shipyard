import { run } from "./cli.ts";
import { style, terminalPrompter } from "./prompt.ts";
import { findSources } from "./source.ts";

const color = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR && process.env.TERM !== "dumb";
const s = style(color);
const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY);

process.exitCode = await run(process.argv.slice(2), {
  cwd: process.cwd(),
  out: (t) => process.stdout.write(t),
  err: (t) => process.stderr.write(t),
  style: s,
  ...(interactive ? { prompter: terminalPrompter(process.stdin, process.stdout, s) } : {}),
  sources: () => findSources(),
});
