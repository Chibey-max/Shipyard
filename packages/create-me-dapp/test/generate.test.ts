import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, posix } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { TEMPLATES, TESTNET, findTemplate, type Language } from "../src/catalogue.ts";
import { KIT_DIR, crateName, pruneLock, readWorkspace, standaloneManifest } from "../src/rust.ts";
import { plan, write } from "../src/scaffold.ts";
import { importsOf, projectFoundryToml, stripComments } from "../src/solidity.ts";
import { findSources, readText } from "../src/source.ts";

const sources = findSources();
const text = (v: string | Buffer | undefined) => String(v ?? "");
const PAIRS = TEMPLATES.flatMap((t) => t.languages.map((l) => [t.id, l] as [string, Language]));
const SOLIDITY_PAIRS = PAIRS.filter(([, l]) => l === "solidity");

const dirs: string[] = [];
function tempDir(): string {
  const d = mkdtempSync(join(tmpdir(), "create-me-dapp-"));
  dirs.push(d);
  return d;
}
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

describe.each(PAIRS)("%s in %s", (id, language) => {
  const t = findTemplate(id)!;
  const { files, crate } = plan({ name: "my-dao", template: t, language }, sources);

  it("writes a README, .env.example and .gitignore with the testnet settings", () => {
    const readme = text(files.get("README.md"));
    expect(readme).toContain("# my-dao");
    expect(readme).toContain(t.requirement);
    expect(readme).toContain(TESTNET.chainId);
    expect(readme).not.toContain("\u2014");
    const env = text(files.get(".env.example"));
    expect(env).toContain(`ME_EVM_RPC=${TESTNET.evmRpc}`);
    expect(env).toContain(`ME_ID_REGISTRY=${TESTNET.registry}`);
    expect(env).toContain(language === "solidity" ? "SHIPYARD_EVM_KEY=" : "SHIPYARD_MNEMONIC=");
    expect(text(files.get(".gitignore"))).toMatch(/^\.env$/m);
  });

  it("carries no Shipyard repo paths", () => {
    for (const [path, content] of files) {
      if (path.startsWith("lib/")) continue;
      expect(text(content), path).not.toMatch(/contracts\/(solidity|cosmwasm)|docs\/findings/);
    }
  });

  if (language === "solidity") {
    it("pins the compiler, Paris and the testnet RPC", () => {
      const toml = text(files.get("foundry.toml"));
      expect(toml).toMatch(/solc_version = "0\.8\.\d+"/);
      expect(toml).toContain('evm_version = "paris"');
      expect(toml).toContain(`me_testnet = "${TESTNET.evmRpc}"`);
      expect(toml).not.toContain("fs_permissions");
    });

    it("has the contract, its tests, the kit and every file they import", () => {
      expect(files.has(`src/${t.solidity!.contract}.sol`)).toBe(true);
      expect(files.has("src/me-id/MeIdGated.sol")).toBe(true);
      expect([...files.keys()].some((f) => f.startsWith("test/") && f.endsWith(".t.sol"))).toBe(true);
      const remaps: [string, string][] = [
        ["forge-std/", "lib/forge-std/src/"],
        ["@openzeppelin/contracts/", "lib/openzeppelin-contracts/contracts/"],
      ];
      for (const [path, content] of files) {
        if (!path.endsWith(".sol")) continue;
        for (const spec of importsOf(text(content))) {
          const hit = remaps.find(([p]) => spec.startsWith(p));
          const target = spec.startsWith(".") ? posix.normalize(posix.join(posix.dirname(path), spec)) : hit![1] + spec.slice(hit![0].length);
          expect(files.has(target), `${path} imports ${spec}`).toBe(true);
        }
      }
    });

    it("ships the library licenses with the library code", () => {
      expect(files.has("lib/openzeppelin-contracts/LICENSE")).toBe(true);
      expect([...files.keys()].some((f) => /^lib\/forge-std\/LICENSE/.test(f))).toBe(true);
    });
  } else {
    it("pins Rust 1.78 with the wasm target and the cargo wasm alias", () => {
      expect(text(files.get("rust-toolchain.toml"))).toMatch(/channel = "1\.78"/);
      expect(text(files.get("rust-toolchain.toml"))).toContain("wasm32-unknown-unknown");
      expect(text(files.get(".cargo/config.toml"))).toContain('wasm = "build --release --lib --target wasm32-unknown-unknown"');
    });

    it("builds on its own: no workspace inheritance, the kit vendored, strip on", () => {
      const cargo = text(files.get("Cargo.toml"));
      expect(crate).toBe("my-dao");
      expect(cargo).toMatch(/^name = "my-dao"$/m);
      expect(cargo).not.toMatch(/workspace = true/);
      expect(cargo).toContain(`path = "${KIT_DIR}"`);
      expect(cargo).toMatch(/^\[workspace\]$/m);
      expect(cargo).toMatch(/^strip = true$/m);
      expect(cargo).toMatch(/^cosmwasm-std = \{ version = "1\.5"/m);
      expect(text(files.get(`${KIT_DIR}/Cargo.toml`))).toMatch(/^name = "shipyard-me-id"$/m);
      expect(files.has(`${KIT_DIR}/src/lib.rs`)).toBe(true);
      expect(files.has("src/contract.rs")).toBe(true);
    });

    it("keeps the repo's pins in Cargo.lock", () => {
      const lock = text(files.get("Cargo.lock"));
      expect(lock).toMatch(/name = "zeroize"\nversion = "1\.8\.1"/);
      expect(lock).toMatch(/name = "base64ct"\nversion = "1\.6\.0"/);
      expect(lock).toMatch(/name = "my-dao"\nversion = "0\.1\.0"\ndependencies/);
      expect(lock).not.toMatch(/name = "me-(id-example|escrow|savings-circle|gated-membership)"/);
    });
  }
});

describe("Cargo.lock pruning", () => {
  const lock = readText(sources.root, "Cargo.lock");
  const members = [...lock.matchAll(/\[\[package\]\]\nname = "([^"]+)"\nversion = "[^"]+"\n(?!source)/g)].map((m) => m[1]!);

  it("gives back the same file when every workspace member is kept", () => {
    expect(members.length).toBeGreaterThan(3);
    expect(pruneLock(lock, Object.fromEntries(members.map((m) => [m, m])))).toBe(lock);
  });

  it("re-sorts a renamed member like Cargo does", () => {
    const out = pruneLock(lock, { "me-escrow": "aaa-first", "shipyard-me-id": "shipyard-me-id" });
    expect(out.indexOf('name = "aaa-first"')).toBeLessThan(out.indexOf('name = "base64ct"'));
  });
});

describe("helpers", () => {
  it("names the crate after the project unless Cargo would refuse it", () => {
    expect(crateName("my-dao", ["cosmwasm-std"])).toBe("my-dao");
    expect(crateName("1dao", [])).toBe("me-1dao");
    expect(crateName("test", [])).toBe("me-test");
    expect(crateName("match", [])).toBe("me-match");
    expect(crateName("serde", ["serde"])).toBe("me-serde");
    expect(crateName("cosmwasm-std", ["cosmwasm-std"])).toBe("me-cosmwasm-std");
  });

  it("fills workspace keys and dependencies, keeping extra keys", () => {
    const ws = readWorkspace('[workspace.package]\nversion = "0.1.0"\n\n[workspace.dependencies]\nserde = { version = "1.0", default-features = false }\nthiserror = "1.0"\n\n[profile.release]\n# keep\nstrip = true\n');
    const out = standaloneManifest('[package]\nname = "x"\nversion.workspace = true\n\n[dependencies]\nserde = { workspace = true, features = ["derive"] }\nthiserror = { workspace = true }\n', ws);
    expect(out).toContain('version = "0.1.0"');
    expect(out).toContain('serde = { version = "1.0", default-features = false, features = ["derive"] }');
    expect(out).toContain('thiserror = "1.0"');
    expect(ws.profile).toBe("# keep\nstrip = true");
  });

  it("finds imports in every form and ignores commented ones", () => {
    const code = `import "./A.sol";\nimport {B, C} from "./BC.sol";\nimport * as D from '../D.sol';\nimport {\n  E\n} from "lib/E.sol";\n// import "./No.sol";\n/* import {X} from "./No2.sol"; */\nstring constant U = "https://x.y/*";\nimport {F} from "./F.sol";`;
    expect(importsOf(code)).toEqual(["./A.sol", "./BC.sol", "../D.sol", "lib/E.sol", "./F.sol"]);
    expect(stripComments('a // b\nc /* d */ e')).toBe("a \nc         e");
  });

  it("reads the live contracts in the repo, and templates/ in the published package", () => {
    expect(sources.bundled).toBe(false);
    const pkg = tempDir();
    mkdirSync(join(pkg, "templates", "contracts"), { recursive: true });
    expect(findSources(pkg)).toEqual({ root: join(pkg, "templates"), bundled: true });
  });

  it("drops repo-only settings from foundry.toml", () => {
    const toml = projectFoundryToml('[profile.default]\n# see docs/findings.md\nevm_version = "paris"\nfs_permissions = []\n', false);
    expect(toml).not.toContain("docs/");
    expect(toml).not.toContain("fs_permissions");
    expect(toml).toContain("[rpc_endpoints]");
  });
});

// The node CI job installs Foundry, so the Solidity templates are built and tested there.
// The Rust templates are built and tested by .github/workflows/create-me-dapp.yml on Rust 1.78.
const FORGE = process.env.FORGE_BIN ?? "forge";
const haveForge = spawnSync(FORGE, ["--version"], { encoding: "utf8" }).status === 0;

describe.skipIf(!haveForge)("generated Solidity projects with Foundry", () => {
  it.each(SOLIDITY_PAIRS)("%s builds and its tests pass", (id) => {
    const target = join(tempDir(), `ci-${id}`);
    write(target, plan({ name: `ci-${id}`, template: findTemplate(id)!, language: "solidity" }, sources).files);
    const r = spawnSync(FORGE, ["test"], { cwd: target, encoding: "utf8" });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toMatch(/0 failed/);
  }, 300_000);
});
