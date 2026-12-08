import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { network } from "@shipyard-me/sdk";
import { attest } from "./commands/attest.ts";
import { compile, test } from "./commands/build.ts";
import { deploy } from "./commands/deploy.ts";
import { balance, convert, meid, tx } from "./commands/read.ts";
import { CliError, defaultContext, type Context } from "./context.ts";
import { render, type Output } from "./output.ts";

// Chain commands only. The shell (help, config, colour), create-me-dapp, doctor, login, notify
// and announce are added by the CLI shell (CLI-02, CLI-06 to CLI-08).
export const HELP = `shipyard: ME Network chain commands

  shipyard meid <address>       ME ID level and status (me1 or 0x)
  shipyard balance <address>    Balance in MEC (8 decimals)
  shipyard tx <hash>            Transaction result and explorer link
  shipyard convert <address>    me1 <-> 0x (same 20 bytes)
  shipyard compile              forge build, or cargo wasm + wasm-opt --signext-lowering
  shipyard test                 forge test or cargo test
  shipyard deploy [--contract <name>] [--args <json>] [--yes]
                                Testnet only; runs tests first; writes deployments.json
  shipyard attest <address> [--subject 0x..] [--main me1..] [--min-level n] [--transfer] [--relay]
                                2 of 3 ME ID proof for MeIdRegistry

Options: --json  --network testnet|mainnet (mainnet is read-only)
Start a project: npx create-me-dapp my-app`;

export async function run(argv: string[], ctx: Context = defaultContext()): Promise<{ code: number; stdout: string }> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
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
      help: { type: "boolean", short: "h", default: false },
    },
  });
  const [cmd, arg] = positionals;
  if (!cmd || values.help) return { code: 0, stdout: HELP };
  if (values.network) ctx = { ...ctx, net: network(values.network) };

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
      default:
        throw new CliError(`unknown command: ${cmd}`, "INPUT", "Run shipyard --help");
    }
    return { code: out.ok === false ? 1 : 0, stdout: render(out, values.json) };
  } catch (e) {
    // "fetch failed" says nothing on its own; the cause says which host and why
    const cause = (e as { cause?: { code?: string; message?: string } }).cause;
    const why = cause && !(e instanceof CliError) ? ` (${cause.code ?? cause.message})` : "";
    const err = e instanceof CliError ? e : new CliError((e as Error).message + why, (e as { code?: string }).code ?? "ERROR");
    const json = { error: { code: err.code, message: err.message, hint: err.hint } };
    const text = [`Error: ${err.message}`, err.hint ? `  ${err.hint}` : "", `  Stuck? shipyard doctor "${err.message.slice(0, 120).replace(/"/g, "'")}"`].filter(Boolean).join("\n");
    return { code: 1, stdout: values.json ? JSON.stringify(json, null, 2) : text };
  }
}

const isMain = process.argv[1] && /(?:main\.ts|shipyard(?:\.mjs)?)$/.test(process.argv[1]);
if (isMain) {
  const rl = process.stdin.isTTY ? createInterface({ input: process.stdin, output: process.stderr }) : null;
  const ctx = defaultContext({
    confirm: rl ? async (q) => /^y(es)?$/i.test((await rl.question(`${q} [y/N] `)).trim()) : null,
  });
  const { code, stdout } = await run(process.argv.slice(2), ctx);
  rl?.close();
  process.stdout.write(stdout + "\n");
  process.exit(code);
}
