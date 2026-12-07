import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { diagnose, diagnoseError, scanProject } from "../src/engine.ts";
import { readProject } from "../src/project.ts";

const REPO = fileURLToPath(new URL("../../../", import.meta.url));

function project(files: Record<string, string>): string {
  const d = mkdtempSync(join(tmpdir(), "doctor-"));
  for (const [p, text] of Object.entries(files)) {
    mkdirSync(join(d, p, ".."), { recursive: true });
    writeFileSync(join(d, p), text);
  }
  return d;
}

describe("diagnoseError", () => {
  it("picks the most specific rule and lists the others", () => {
    const d = diagnoseError("Error compiling Wasm: Validation error: Invalid opcode 0xc0 (at offset 0x10)");
    expect(d.rule).toBe("SIGNEXT");
    expect(d.also).toContain("EVM_TARGET");
    const big = diagnoseError("spendable balance 1umec is smaller than 1000000000000000000umec: insufficient funds");
    expect(big.rule).toBe("DECIMALS");
    expect(big.also).toEqual(["FAUCET"]);
  });

  it("says unknown instead of guessing", () => {
    const d = diagnoseError("account sequence mismatch, expected 3, got 2");
    expect(d).toMatchObject({ known: false, cause: "unknown", fix: [], sources: [] });
    expect(d.rule).toBeUndefined();
  });
});

describe("scanProject", () => {
  it("reads config, lockfiles, .env and source, and skips dependencies and build output", () => {
    const d = project({
      "foundry.toml": '[profile.default]\nsolc = "0.8.24"\n',
      ".env": "ME_REST=http://118.175.0.247:1317\n",
      "node_modules/x/index.js": "const p = \"m/44'/60'/0'/0/0\"; // umec",
      "out/A.sol/A.json": '{"evm_version":"cancun"}',
      "src/A.sol": "contract A {}",
    });
    expect(readProject(d).map((f) => f.path).sort()).toEqual([".env", "foundry.toml", "src/A.sol"]);
    const findings = scanProject(d);
    expect(findings.map((f) => f.rule).sort()).toEqual(["EVM_TARGET", "MAINNET_PORT"]);
    expect(findings.find((f) => f.rule === "MAINNET_PORT")!.evidence[0]).toMatchObject({ file: ".env", line: 1 });
  });

  it("finds nothing in Shipyard's own kits and templates", () => {
    for (const p of ["contracts/solidity", "contracts/cosmwasm", "packages/sdk", "packages/cli", "services/attester"]) {
      expect(scanProject(join(REPO, p)), p).toEqual([]);
    }
  });
});

describe("diagnose (error and project)", () => {
  const d = project({ "foundry.toml": '[profile.default]\nsolc = "0.8.24"\n' });

  it("answers the error first", () => {
    expect(diagnose({ error: "insufficient fees; got: 1umec required: 10000umec", path: d })).toMatchObject({ rule: "GAS_PRICE", findings: [{ rule: "EVM_TARGET" }] });
  });

  it("falls back to a project finding when the error is unknown", () => {
    expect(diagnose({ error: "execution reverted", path: d })).toMatchObject({ known: true, rule: "EVM_TARGET" });
    expect(diagnose({ path: d }).rule).toBe("EVM_TARGET");
  });

  it("is unknown when nothing matches", () => {
    expect(diagnose({ error: "execution reverted" })).toMatchObject({ known: false, findings: [] });
    expect(diagnose({ path: project({ "README.md": "hi" }) }).known).toBe(false);
  });
});
