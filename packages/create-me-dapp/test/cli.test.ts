import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { parseArgs, run, UsageError, type Io } from "../src/cli.ts";
import type { Choice, Prompter } from "../src/prompt.ts";
import { style } from "../src/prompt.ts";
import { findSources } from "../src/source.ts";

const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Answers questions from a script: text answers in order, selects by label. */
function scripted(answers: string[]): Prompter & { asked: string[] } {
  const asked: string[] = [];
  return {
    asked,
    async text(question, initial, validate) {
      asked.push(question);
      const v = answers.shift() || initial;
      const problem = validate(v);
      if (problem) throw new Error(problem);
      return v;
    },
    async select<T>(question: string, choices: Choice<T>[]) {
      asked.push(`${question}: ${choices.map((c) => c.label).join(", ")}`);
      const want = answers.shift();
      const hit = choices.find((c) => c.label === want);
      if (!hit) throw new Error(`no choice ${want} for ${question}`);
      return hit.value;
    },
  };
}

function io(prompter?: Prompter) {
  const cwd = mkdtempSync(join(tmpdir(), "create-me-dapp-cli-"));
  dirs.push(cwd);
  const out: string[] = [];
  const err: string[] = [];
  const value: Io = {
    cwd,
    out: (s) => out.push(s),
    err: (s) => err.push(s),
    style: style(false),
    ...(prompter ? { prompter } : {}),
    sources: () => findSources(),
  };
  return { io: value, cwd, out, err };
}

describe("parseArgs", () => {
  it("reads the flags shipyard-mcp passes", () => {
    expect(parseArgs(["my-dao", "--template", "poll", "--lang", "solidity", "--network", "testnet", "--yes"])).toMatchObject({
      name: "my-dao",
      template: "poll",
      lang: "solidity",
      network: "testnet",
      yes: true,
    });
  });

  it("takes short flags and --flag=value", () => {
    expect(parseArgs(["-t", "escrow", "-y", "x"])).toMatchObject({ template: "escrow", yes: true, name: "x" });
    expect(parseArgs(["--template=escrow", "-l", "rust"])).toMatchObject({ template: "escrow", lang: "rust" });
  });

  it("refuses unknown flags, missing values and two names", () => {
    expect(() => parseArgs(["--force"])).toThrow(UsageError);
    expect(() => parseArgs(["--template"])).toThrow(/needs a value/);
    expect(() => parseArgs(["a", "b"])).toThrow(/one project name/);
  });
});

describe("create-me-dapp", () => {
  it("creates the project shipyard-mcp asks for, without questions", async () => {
    const t = io();
    const code = await run(["my-dao", "--template", "poll", "--lang", "solidity", "--network", "testnet", "--yes"], t.io);
    expect(code, t.err.join("")).toBe(0);
    expect(existsSync(join(t.cwd, "my-dao", "src", "OneHumanOneVotePoll.sol"))).toBe(true);
    expect(readFileSync(join(t.cwd, "my-dao", "README.md"), "utf8")).toContain("shipyard deploy --contract OneHumanOneVotePoll");
    expect(t.out.join("")).toContain("cd my-dao");
  });

  it("asks language, then only the templates in that language", async () => {
    const p = scripted(["club", "Rust", "Escrow"]);
    const t = io(p);
    expect(await run([], t.io)).toBe(0);
    expect(p.asked).toEqual(["Project name", "Language: Solidity, Rust", "Template: ME ID membership, Escrow, Savings circle"]);
    expect(readFileSync(join(t.cwd, "club", "Cargo.toml"), "utf8")).toMatch(/^name = "club"$/m);
  });

  it("skips the language question for a one-language template", async () => {
    const p = scripted([]);
    const t = io(p);
    expect(await run(["vote", "--template", "poll"], t.io)).toBe(0);
    expect(p.asked).toEqual([]);
  });

  it("uses the defaults with --yes: membership in Rust, like shipyard-mcp", async () => {
    const t = io(scripted([]));
    expect(await run(["--yes"], t.io)).toBe(0);
    expect(existsSync(join(t.cwd, "my-me-dapp", "Cargo.toml"))).toBe(true);
  });

  it("needs flags when there is no terminal to ask", async () => {
    const t = io();
    expect(await run(["my-dao"], t.io)).toBe(2);
    expect(t.err.join("")).toMatch(/Language not given/);
    expect(existsSync(join(t.cwd, "my-dao"))).toBe(false);
  });

  it("refuses mainnet", async () => {
    const t = io();
    expect(await run(["my-dao", "--template", "poll", "--network", "mainnet", "--yes"], t.io)).toBe(2);
    expect(t.err.join("")).toMatch(/testnet only/);
  });

  it("refuses a language the template does not come in", async () => {
    const t = io();
    expect(await run(["my-dao", "--template", "poll", "--lang", "rust", "--yes"], t.io)).toBe(2);
    expect(t.err.join("")).toMatch(/poll comes in solidity, not rust/);
  });

  it("refuses a bad name and an unknown template", async () => {
    const t = io();
    expect(await run(["My_Dao", "--template", "poll", "--yes"], t.io)).toBe(2);
    expect(await run(["my-dao", "--template", "nft", "--yes"], t.io)).toBe(2);
    expect(t.err.join("")).toMatch(/not a usable project name[\s\S]*no template "nft"/);
  });

  it("never writes into a folder that has files", async () => {
    const t = io();
    mkdirSync(join(t.cwd, "my-dao"));
    writeFileSync(join(t.cwd, "my-dao", "keep.txt"), "mine");
    expect(await run(["my-dao", "--template", "poll", "--yes"], t.io)).toBe(1);
    expect(t.err.join("")).toMatch(/already exists and is not empty/);
    expect(readFileSync(join(t.cwd, "my-dao", "keep.txt"), "utf8")).toBe("mine");
  });

  it("prints help, the version and the template list", async () => {
    const t = io();
    expect(await run(["--help"], t.io)).toBe(0);
    expect(await run(["--version"], t.io)).toBe(0);
    expect(await run(["--list"], t.io)).toBe(0);
    const out = t.out.join("");
    expect(out).toContain("npx create-me-dapp [name] [options]");
    expect(out).toMatch(/^\d+\.\d+\.\d+$/m);
    expect(out).toMatch(/^savings-circle\s+rust/m);
    expect(out).not.toContain("\u2014");
  });
});
