import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { run, VERSION } from "../src/main.ts";
import { colorEnabled } from "../src/style.ts";
import { ctx, mockFetch, tempDir } from "./helpers.ts";

const ESC = "\u001b[";

describe("help and version (CLI-08)", () => {
  it("prints an overview with every command", async () => {
    const r = await run([], ctx());
    for (const c of ["meid", "balance", "tx", "convert", "compile", "test", "deploy", "attest", "doctor", "config"]) expect(r.stdout).toContain(`shipyard ${c}`);
    expect(r.stdout).toContain("npx create-me-dapp");
    expect((await run(["help"], ctx())).stdout).toBe(r.stdout);
  });

  it("prints a page per command, by help <cmd> or <cmd> --help", async () => {
    const a = await run(["help", "deploy"], ctx());
    expect(a.code).toBe(0);
    expect(a.stdout).toContain("Testnet only");
    expect((await run(["deploy", "--help"], ctx())).stdout).toBe(a.stdout);
    expect((await run(["help", "fly"], ctx())).code).toBe(1);
  });

  it("prints the version", async () => {
    expect(VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect((await run(["--version"], ctx())).stdout).toBe(VERSION);
    expect(JSON.parse((await run(["-v", "--json"], ctx())).stdout)).toEqual({ version: VERSION });
  });

  it("explains an unknown option instead of crashing", async () => {
    const r = await run(["meid", "--frobnicate"], ctx());
    expect(r.code).toBe(2);
    expect(r.stdout).toMatch(/^Error: Unknown option '--frobnicate'/);
    expect(r.stdout).toContain("shipyard --help");
  });
});

describe("colour (CLI-08)", () => {
  it("is on in a terminal and off in CI, with NO_COLOR, a dumb terminal or never", () => {
    expect(colorEnabled({ isTTY: true, env: {} })).toBe(true);
    expect(colorEnabled({ isTTY: false, env: {} })).toBe(false);
    expect(colorEnabled({ isTTY: true, env: { CI: "true" } })).toBe(false);
    expect(colorEnabled({ isTTY: true, env: { NO_COLOR: "" } })).toBe(false);
    expect(colorEnabled({ isTTY: true, env: { TERM: "dumb" } })).toBe(false);
    expect(colorEnabled({ isTTY: true, env: {}, config: "never" })).toBe(false);
    expect(colorEnabled({ isTTY: false, env: { CI: "1" }, config: "always" })).toBe(true);
    expect(colorEnabled({ isTTY: false, env: { FORCE_COLOR: "1" } })).toBe(true);
  });

  it("colours only when asked, never with --json or --no-color", async () => {
    expect((await run(["meid", "nope"], ctx(), { color: true })).stdout).toContain(ESC);
    expect((await run(["meid", "nope"], ctx(), { color: false })).stdout).not.toContain(ESC);
    expect((await run(["meid", "nope", "--no-color"], ctx(), { color: true })).stdout).not.toContain(ESC);
    expect((await run(["meid", "nope", "--json"], ctx(), { color: true })).stdout).not.toContain(ESC);
  });
});

describe("shipyard config (CLI-08)", () => {
  it("sets, gets, lists and unsets settings in the config file", async () => {
    const c = ctx();
    const file = c.env.SHIPYARD_CONFIG!;
    expect((await run(["config", "path"], c)).stdout).toBe(file);
    expect((await run(["config", "set", "doctorUrl", "https://doctor.example"], c)).code).toBe(0);
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({ doctorUrl: "https://doctor.example" });
    expect((await run(["config", "get", "doctorUrl"], c)).stdout).toBe("https://doctor.example");
    expect((await run(["config"], c)).stdout).toContain("doctorUrl  https://doctor.example");
    await run(["config", "unset", "doctorUrl"], c);
    expect((await run(["config", "get", "doctorUrl"], c)).stdout).toBe("(not set)");
  });

  it("refuses unknown keys, bad values and anything secret", async () => {
    const c = ctx();
    for (const args of [["set", "network", "devnet"], ["set", "signers", "not a url"], ["set", "SHIPYARD_EVM_KEY", "0xabc"], ["set", "mnemonic", "word word"]]) {
      const r = await run(["config", ...args], c);
      expect(r.code).toBe(1);
    }
    expect((await run(["config", "set", "mnemonic", "x"], c)).stdout).toContain("never in the config file");
  });

  it("environment variables beat the file, and flags beat both", async () => {
    const c = ctx();
    await run(["config", "set", "network", "mainnet"], c);
    const fetch = mockFetch({ "/cosmos/bank/v1beta1/balances/": { balances: [{ denom: "umec", amount: "1" }] } });
    const ADDR = "me1wzvhjux9rqfdcwspp37srdgwp5tac7wgc9jya3";
    expect(JSON.parse((await run(["balance", ADDR, "--json"], { ...c, fetch })).stdout).network).toBe("mainnet");
    expect(JSON.parse((await run(["balance", ADDR, "--json"], { ...c, fetch, env: { ...c.env, SHIPYARD_NETWORK: "testnet" } })).stdout).network).toBe("testnet");
    expect(JSON.parse((await run(["balance", ADDR, "--json", "--network", "testnet"], { ...c, fetch })).stdout).network).toBe("testnet");
    expect((await run(["config"], { ...c, env: { ...c.env, SHIPYARD_NETWORK: "testnet" } })).stdout).toContain("[from SHIPYARD_NETWORK]");
  });

  it("explains a broken config file", async () => {
    const c = ctx();
    writeFileSync(c.env.SHIPYARD_CONFIG!, "{oops");
    const r = await run(["meid", "x"], c);
    expect(r.code).toBe(1);
    expect(r.stdout).toContain("not valid JSON");
  });
});

describe("shipyard doctor (CLI-06)", () => {
  const offlineHub = mockFetch({});

  it("answers a known error from the rules, offline", async () => {
    const r = await run(["doctor", "Querier system error: Unsupported query type: 'Stargate queries are disabled'", "--offline"], ctx({ fetch: offlineHub }));
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("[STARGATE_OFF]");
    expect(r.stdout).toContain("Fix");
    const j = JSON.parse((await run(["doctor", "--error", "Stargate queries are disabled", "--offline", "--json"], ctx({ fetch: offlineHub }))).stdout);
    expect(j).toMatchObject({ state: "answered", via: "rules", diagnosis: { rule: "STARGATE_OFF" } });
  });

  it("asks the Doctor API for errors no rule knows, and gives the website's answer", async () => {
    let sent: unknown;
    const fetch = (async (input: string | URL, init?: RequestInit) => {
      if (String(input) === "https://doctor.example/diagnose") {
        sent = JSON.parse(String(init?.body));
        return Response.json({ state: "answered", via: "api", input: "x", facts: [], steps: [{ label: "ME repositories searched", status: "done" }], findings: [], diagnosis: { known: true, title: "From ME's code and docs", cause: "Two transactions used one sequence.", fix: ["Wait one block"], sources: ["https://github.com/openmetaearth/ethermint/blob/main/app/ante/sigverify.go#L1-L40"], evidence: [], also: [] } });
      }
      return offlineHub(input, init);
    }) as typeof globalThis.fetch;
    const r = await run(["doctor", "account sequence mismatch"], ctx({ fetch, env: { SHIPYARD_DOCTOR_URL: "https://doctor.example" } }));
    expect(sent).toEqual({ mode: "error", error: "account sequence mismatch", source: "cli" });
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("Two transactions used one sequence.");
    expect(r.stdout).toContain("sigverify.go#L1-L40");
  });

  it("says it is not sure rather than guess, and exits 1", async () => {
    const r = await run(["doctor", "account sequence mismatch", "--offline"], ctx({ fetch: offlineHub }));
    expect(r.code).toBe(1);
    expect(r.stdout).toContain("Doctor is not sure.");
  });

  it("scans a project folder for ME traps", async () => {
    const dir = tempDir();
    // built in two parts so Doctor's scan of this repo does not flag the fixture itself
    writeFileSync(join(dir, ".env"), `ME_REST=http://118.175.0.247:${"13"}17\n`);
    const r = await run(["doctor", dir], ctx());
    expect(r.code).toBe(1);
    expect(r.stdout).toContain("[MAINNET_PORT]");
    expect(r.stdout).toContain(".env:1");
    const clean = await run(["doctor"], ctx());
    expect(clean.code).toBe(0);
    expect(clean.stdout).toContain("No ME traps found");
  });

  it("offers Doctor when a command fails, and runs it on yes", async () => {
    const asked: string[] = [];
    const c = ctx({ fetch: mockFetch({}), confirm: async (q) => (asked.push(q), true), env: { SHIPYARD_DOCTOR_URL: "http://127.0.0.1:9", SHIPYARD_SIGNERS: "" } });
    // no signers, so attest fails at once with NO_SIGNERS instead of asking the live attesters
    const r = await run(["attest", "me1wzvhjux9rqfdcwspp37srdgwp5tac7wgc9jya3"], c);
    expect(r.code).toBe(1);
    expect(asked).toEqual(["Ask Doctor about this error?"]);
    expect(r.stdout).toMatch(/Error: [\s\S]*\n\n(Doctor|Doctor is not sure)/);
    const no = await run(["attest", "me1wzvhjux9rqfdcwspp37srdgwp5tac7wgc9jya3"], ctx({ confirm: async () => false, env: { SHIPYARD_SIGNERS: "" } }));
    expect(no.stdout).toContain('Stuck? shipyard doctor "');
  });
});
