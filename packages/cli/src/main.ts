import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { network } from "@shipyard-me/sdk";
import { attest } from "./commands/attest.ts";
import { compile, test } from "./commands/build.ts";
import { deploy } from "./commands/deploy.ts";
import { doctor } from "./commands/doctor.ts";
import { balance, convert, meid, tx } from "./commands/read.ts";
import { announce, autoReport, loginTelegram, logoutTelegram, notify } from "./commands/telegram.ts";
import { verify } from "./commands/verify.ts";
import { configCommand, configPath, readConfig, withConfig } from "./config.ts";
import { CliError, defaultContext, type Context } from "./context.ts";
import { commandHelp, overview } from "./help.ts";
import { render, type Output } from "./output.ts";
import { colorEnabled, style } from "./style.ts";

export const VERSION = (JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string }).version;

export interface RunOptions {
  /** colour the output (the bin decides from the terminal and environment) */
  color?: boolean;
}

const OPTIONS = {
  json: { type: "boolean", default: false },
  network: { type: "string" },
  contract: { type: "string" },
  args: { type: "string" },
  label: { type: "string" },
  rpc: { type: "string" },
  yes: { type: "boolean", short: "y", default: false },
  signers: { type: "string" },
  subject: { type: "string" },
  main: { type: "string" },
  "min-level": { type: "string" },
  transfer: { type: "boolean", default: false },
  relay: { type: "boolean", default: false },
  error: { type: "string" },
  tx: { type: "string" },
  offline: { type: "boolean", default: false },
  save: { type: "boolean", default: false },
  claims: { type: "string" },
  snapshot: { type: "string" },
  telegram: { type: "boolean", default: false },
  group: { type: "string" },
  color: { type: "boolean" },
  "no-color": { type: "boolean", default: false },
  version: { type: "boolean", short: "v", default: false },
  help: { type: "boolean", short: "h", default: false },
} as const;

function failure(e: unknown, asJson: boolean, s = style(false)): { err: CliError; text: string } {
  // "fetch failed" says nothing on its own; the cause says which host and why
  const cause = (e as { cause?: { code?: string; message?: string } }).cause;
  const why = cause && !(e instanceof CliError) ? ` (${cause.code ?? cause.message})` : "";
  const err = e instanceof CliError ? e : new CliError((e as Error).message + why, (e as { code?: string }).code ?? "ERROR");
  const json = { error: { code: err.code, message: err.message, hint: err.hint } };
  const text = [`${s.red("Error:")} ${err.message}`, err.hint ? s.dim(`  ${err.hint}`) : ""].filter(Boolean).join("\n");
  return { err, text: asJson ? JSON.stringify(json, null, 2) : text };
}

export async function run(argv: string[], ctx: Context = defaultContext(), opts: RunOptions = {}): Promise<{ code: number; stdout: string }> {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, allowPositionals: true, options: OPTIONS });
  } catch (e) {
    const msg = (e as Error).message.replace(/\. To specify a positional argument.*$/s, "");
    return { code: 2, stdout: `Error: ${msg}\n  Run shipyard --help` };
  }
  const { values, positionals } = parsed;
  const [cmd, arg, ...rest] = positionals;

  // config file under the environment, flags over both
  let config;
  try {
    config = readConfig(configPath(ctx.env));
  } catch (e) {
    return { code: 1, stdout: failure(e, values.json).text };
  }
  ctx = { ...ctx, env: withConfig(ctx.env, config) };
  const net = values.network ?? ctx.env.SHIPYARD_NETWORK;
  if (net) ctx = { ...ctx, net: network(net) };
  const on = values["no-color"] || values.json ? false : values.color === true ? true : (opts.color ?? false);
  const s = style(on);

  if (values.version) return { code: 0, stdout: values.json ? JSON.stringify({ version: VERSION }) : VERSION };
  if (!cmd || (cmd === "help" && !arg)) return { code: 0, stdout: overview(s, VERSION) };
  if (cmd === "help" || values.help) {
    const page = commandHelp(cmd === "help" ? arg! : cmd, s);
    return page ? { code: 0, stdout: page } : { code: 1, stdout: failure(new CliError(`unknown command: ${cmd === "help" ? arg : cmd}`, "INPUT", "Run shipyard --help"), values.json, s).text };
  }

  try {
    let out: Output;
    switch (cmd) {
      case "meid":
        out = await meid(ctx, arg);
        break;
      case "balance":
        out = await balance(ctx, arg);
        break;
      case "tx":
        out = await tx(ctx, arg);
        break;
      case "convert":
        out = await convert(ctx, arg);
        break;
      case "compile":
        out = await compile(ctx);
        break;
      case "test":
        out = await test(ctx);
        break;
      case "deploy":
        out = await deploy(ctx, { network: values.network, contract: values.contract, args: values.args, label: values.label, yes: values.yes, rpc: values.rpc });
        break;
      case "attest":
        out = await attest(ctx, arg, {
          signers: values.signers,
          subject: values.subject,
          main: values.main,
          minLevel: values["min-level"] ? Number(values["min-level"]) : undefined,
          transfer: values.transfer,
          relay: values.relay,
        });
        break;
      case "doctor":
        out = await doctor(ctx, arg, { error: values.error, tx: values.tx, offline: values.offline }, s);
        break;
      case "verify":
        out = await verify(ctx, { offline: values.offline, save: values.save, claims: values.claims, snapshot: values.snapshot });
        break;
      case "login":
      case "logout":
        if (!values.telegram) throw new CliError(`shipyard ${cmd} needs --telegram`, "INPUT", `shipyard ${cmd} --telegram`);
        out = cmd === "login" ? await loginTelegram(ctx) : logoutTelegram(ctx);
        break;
      case "notify":
        out = await notify(ctx, [arg, ...rest].filter(Boolean).join(" "));
        break;
      case "announce":
        out = await announce(ctx, values.group, [arg, ...rest].filter(Boolean).join(" "));
        break;
      case "config":
        out = configCommand(ctx.env, [arg, ...rest].filter((x): x is string => x !== undefined));
        break;
      default:
        throw new CliError(`unknown command: ${cmd}`, "INPUT", "Run shipyard --help");
    }
    // SIG-01: a linked Telegram account hears about deploys, tests and proofs
    if (cmd === "deploy" || cmd === "test" || cmd === "attest") await autoReport(ctx, cmd, out);
    return { code: out.ok === false ? 1 : 0, stdout: render(out, values.json) };
  } catch (e) {
    const { err, text } = failure(e, values.json, s);
    if (values.json || cmd === "doctor" || cmd === "config" || err.code === "INPUT") return { code: 1, stdout: text };
    // CLI-06: offer Doctor when a command fails
    const ask = `${err.message}${err.hint ? `\n${err.hint}` : ""}`;
    if (ctx.confirm && (await ctx.confirm("Ask Doctor about this error?"))) {
      try {
        const d = await doctor(ctx, undefined, { error: ask }, s);
        return { code: 1, stdout: `${text}\n\n${d.text}` };
      } catch {
        return { code: 1, stdout: text };
      }
    }
    return { code: 1, stdout: `${text}\n${s.dim(`  Stuck? shipyard doctor "${err.message.slice(0, 120).replace(/"/g, "'")}"`)}` };
  }
}

const isMain = process.argv[1] && /(?:main\.ts|main\.js|shipyard(?:\.mjs)?)$/.test(process.argv[1]);
if (isMain) {
  const rl = process.stdin.isTTY ? createInterface({ input: process.stdin, output: process.stderr }) : null;
  const ctx = defaultContext({
    confirm: rl ? async (q) => /^y(es)?$/i.test((await rl.question(`${q} [y/N] `)).trim()) : null,
  });
  let configColor: string | undefined;
  try {
    configColor = withConfig(process.env, readConfig(configPath(process.env))).SHIPYARD_COLOR;
  } catch {
    configColor = undefined;
  }
  const color = colorEnabled({ isTTY: Boolean(process.stdout.isTTY), env: process.env, config: configColor });
  const { code, stdout } = await run(process.argv.slice(2), ctx, { color });
  rl?.close();
  process.stdout.write(stdout + "\n");
  process.exit(code);
}
