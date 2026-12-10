import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { LANGUAGES, TEMPLATES, TESTNET, findTemplate, isLanguage, type Language, type Template } from "./catalogue.ts";
import type { Prompter, Style } from "./prompt.ts";
import { NAME_PATTERN, checkTarget, plan, write } from "./scaffold.ts";
import type { Sources } from "./source.ts";

export interface Args {
  name?: string;
  template?: string;
  lang?: string;
  network: string;
  yes: boolean;
  help: boolean;
  version: boolean;
  list: boolean;
}

export class UsageError extends Error {}

const VALUE_FLAGS: Record<string, "template" | "lang" | "network"> = {
  "--template": "template",
  "-t": "template",
  "--lang": "lang",
  "--language": "lang",
  "-l": "lang",
  "--network": "network",
  "-n": "network",
};

export function parseArgs(argv: string[]): Args {
  const args: Args = { network: "testnet", yes: false, help: false, version: false, list: false };
  for (let i = 0; i < argv.length; i++) {
    const raw = argv[i]!;
    const [flag, inline] = raw.startsWith("--") && raw.includes("=") ? [raw.slice(0, raw.indexOf("=")), raw.slice(raw.indexOf("=") + 1)] : [raw, undefined];
    const key = VALUE_FLAGS[flag];
    if (key) {
      const value = inline ?? argv[++i];
      if (value === undefined || value.startsWith("-")) throw new UsageError(`${flag} needs a value`);
      args[key] = value;
    } else if (flag === "--yes" || flag === "-y") args.yes = true;
    else if (flag === "--help" || flag === "-h") args.help = true;
    else if (flag === "--version" || flag === "-v") args.version = true;
    else if (flag === "--list") args.list = true;
    else if (flag.startsWith("-")) throw new UsageError(`unknown option ${flag}`);
    else if (args.name === undefined) args.name = flag;
    else throw new UsageError(`one project name only (got ${args.name} and ${flag})`);
  }
  return args;
}

export function usage(s: Style): string {
  const ids = TEMPLATES.map((t) => `    ${t.id.padEnd(16)}${t.languages.map((l) => LANGUAGES[l].label).join(", ").padEnd(18)}${s.dim(t.summary)}`);
  return `${s.bold("create-me-dapp")}: start an ME Network project with ME ID wired in

${s.bold("Usage")}
  npx create-me-dapp [name] [options]

${s.bold("Options")}
  -t, --template <id>     ${TEMPLATES.map((t) => t.id).join(", ")}
  -l, --lang <language>   solidity or rust
  -n, --network <name>    testnet (the only one Shipyard deploys to)
  -y, --yes               no questions: defaults for anything not given
      --list              list the templates
  -h, --help              this help
  -v, --version           version

${s.bold("Templates")}
${ids.join("\n")}

${s.bold("Examples")}
  npx create-me-dapp my-dao --template poll
  npx create-me-dapp my-club --template membership --lang rust --yes
`;
}

export interface Io {
  cwd: string;
  out: (s: string) => void;
  err: (s: string) => void;
  style: Style;
  /** Absent when there is no terminal to ask */
  prompter?: Prompter;
  sources: () => Sources;
}

export function validateName(name: string): string | null {
  if (NAME_PATTERN.test(name)) return null;
  return "use lowercase letters, digits and dashes, starting with a letter or digit (up to 63)";
}

function version(): string {
  return JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
}

async function choose(args: Args, io: Io): Promise<{ name: string; template: Template; language: Language }> {
  const ask = args.yes ? undefined : io.prompter;
  const missing = (what: string, flag: string) =>
    new UsageError(`${what} not given. Pass ${flag}, run in a terminal to answer questions, or add --yes for the defaults.`);

  let name = args.name;
  if (name === undefined) {
    if (ask) name = await ask.text("Project name", "my-me-dapp", (v) => validateName(v));
    else if (args.yes) name = "my-me-dapp";
    else throw missing("Project name", "a name");
  }
  const bad = validateName(name);
  if (bad) throw new UsageError(`"${name}" is not a usable project name: ${bad}`);

  let template = args.template === undefined ? undefined : findTemplate(args.template);
  if (args.template !== undefined && !template) {
    throw new UsageError(`no template "${args.template}". Pick one of: ${TEMPLATES.map((t) => t.id).join(", ")}`);
  }
  let language: Language | undefined;
  if (args.lang !== undefined) {
    const l = args.lang.toLowerCase();
    if (!isLanguage(l)) throw new UsageError(`--lang is solidity or rust, not ${args.lang}`);
    if (template && !template.languages.includes(l)) {
      throw new UsageError(`${template.id} comes in ${template.languages.join(" and ")}, not ${l}`);
    }
    language = l;
  }

  if (!language) {
    const offered: Language[] = template ? template.languages : ["solidity", "rust"];
    if (offered.length === 1) language = offered[0]!;
    else if (ask) {
      language = await ask.select(
        "Language",
        offered.map((l) => ({ value: l, label: LANGUAGES[l].label, hint: LANGUAGES[l].hint })),
      );
    } else if (args.yes) language = (template ?? TEMPLATES[0]!).languages[0]!;
    else throw missing("Language", "--lang");
  }
  if (!template) {
    const offered = TEMPLATES.filter((t) => t.languages.includes(language!));
    if (ask) {
      template = await ask.select(
        "Template",
        offered.map((t) => ({ value: t, label: t.name, hint: t.summary })),
      );
    } else if (args.yes) template = offered[0]!;
    else throw missing("Template", "--template");
  }
  return { name, template, language };
}

/** Runs create-me-dapp and returns the exit code. */
export async function run(argv: string[], io: Io): Promise<number> {
  const s = io.style;
  const fail = (e: unknown, code: number) => {
    io.err(`${s.error("✖")} ${e instanceof Error ? e.message : String(e)}\n`);
    return code;
  };
  let args: Args;
  try {
    args = parseArgs(argv);
  } catch (e) {
    return fail(e, 2);
  }
  if (args.help) {
    io.out(usage(s));
    return 0;
  }
  if (args.version) {
    io.out(`${version()}\n`);
    return 0;
  }
  if (args.list) {
    for (const t of TEMPLATES) io.out(`${t.id.padEnd(16)}${t.languages.join(", ").padEnd(18)}${t.summary}\n`);
    return 0;
  }
  if (args.network !== "testnet") {
    const why =
      args.network === "mainnet"
        ? "Shipyard builds for ME testnet only: ME has not published mainnet EVM settings, and projects never touch mainnet funds."
        : `unknown network "${args.network}"; the only one is testnet.`;
    return fail(new UsageError(why), 2);
  }

  try {
    if (io.prompter && !args.yes) io.out(`\n${s.accent("Shipyard")} ${s.dim("create-me-dapp")}\n\n`);
    const choice = await choose(args, io);
    const target = resolve(io.cwd, choice.name);
    checkTarget(target);
    const { files, crate } = plan(choice, io.sources());
    write(target, files);

    const where = relative(io.cwd, target) || ".";
    const lang = LANGUAGES[choice.language].label;
    const network = choice.language === "solidity" ? `${TESTNET.label} (EVM chain ${TESTNET.evmChainId})` : `${TESTNET.label} (${TESTNET.chainId})`;
    const next =
      choice.language === "solidity"
        ? ["forge test", "cp .env.example .env", `shipyard deploy --contract ${choice.template.solidity!.contract}`]
        : ["cargo test", "cp .env.example .env", "shipyard deploy"];
    io.out(
      [
        "",
        `${s.ok("✔")} Created ${s.bold(where)}: ${choice.template.name} in ${lang}, ${files.size} files.`,
        `  ${s.dim("Network")}   ${network}`,
        ...(crate ? [`  ${s.dim("Crate")}     ${crate}`] : []),
        "",
        `${s.bold("Next")}`,
        `  cd ${where}`,
        ...next.map((c) => `  ${c}`),
        "",
        `${s.dim("README.md has the deploy steps and the ME rules the project already follows.")}`,
        "",
      ].join("\n"),
    );
    return 0;
  } catch (e) {
    if (e instanceof Error && e.message === "cancelled") return fail(new Error("Cancelled. Nothing was written."), 130);
    return fail(e, e instanceof UsageError ? 2 : 1);
  }
}
