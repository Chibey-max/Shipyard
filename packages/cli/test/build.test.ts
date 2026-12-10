import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { run } from "../src/main.ts";
import { ctx, fakeRunner, tempDir } from "./helpers.ts";

function foundryDir() {
  const d = tempDir();
  writeFileSync(join(d, "foundry.toml"), "[profile.default]\n");
  return d;
}

function cosmwasmDir(wasmBytes = 1000) {
  const d = tempDir();
  writeFileSync(join(d, "Cargo.toml"), '[package]\nname = "x"\n[dependencies]\ncosmwasm-std = "1.5"\n');
  // cargo "builds" a wasm, wasm-opt "writes" the optimized one
  const runner = fakeRunner({}, (cmd, args) => {
    if (cmd === "cargo" && args[0] === "build") {
      const rel = join(d, "target", "wasm32-unknown-unknown", "release");
      mkdirSync(rel, { recursive: true });
      writeFileSync(join(rel, "my_contract.wasm"), Buffer.alloc(wasmBytes));
    }
    if (cmd === "npx") writeFileSync(args[args.length - 1]!, Buffer.alloc(wasmBytes));
  });
  return { d, runner };
}

describe("shipyard compile and test (CLI-04)", () => {
  it("Foundry: forge build and forge test", async () => {
    const { run: r, calls } = fakeRunner();
    const d = foundryDir();
    expect((await run(["compile"], ctx({ cwd: d, run: r }))).code).toBe(0);
    expect((await run(["test"], ctx({ cwd: d, run: r }))).stdout).toBe("All tests passed.");
    expect(calls).toEqual(["forge build", "forge test"]);
  });

  it("CosmWasm: cargo wasm build, then wasm-opt with signext lowering", async () => {
    const { d, runner } = cosmwasmDir();
    const r = await run(["compile", "--json"], ctx({ cwd: d, run: runner.run }));
    expect(r.code).toBe(0);
    expect(JSON.parse(r.stdout).artifacts).toEqual([{ name: "my_contract", bytes: 1000, floats: false }]);
    expect(runner.calls[0]).toBe("cargo build --release --lib --target wasm32-unknown-unknown");
    expect(runner.calls[1]).toMatch(/^npx -y -p binaryen@116 wasm-opt -Oz --signext-lowering --strip-debug .*my_contract\.wasm -o .*artifacts[\\/]my_contract\.wasm$/);
  });

  it("flags wasm with float instructions, which ME rejects", async () => {
    const { d, runner } = cosmwasmDir();
    const withFloats: typeof runner.run = async (cmd, args, o) => {
      const r = await runner.run(cmd, args, o);
      return args.includes("--print") ? { code: 0, output: "(func $f (f64.load offset=8 (local.get $0)))" } : r;
    };
    const r = await run(["compile"], ctx({ cwd: d, run: withFloats }));
    expect(r.code).toBe(1);
    expect(r.stdout).toContain("Has float instructions, which ME rejects: my_contract");
  });

  it("flags wasm over the 800 KB upload limit", async () => {
    const { d, runner } = cosmwasmDir(900 * 1024);
    const r = await run(["compile"], ctx({ cwd: d, run: runner.run }));
    expect(r.code).toBe(1);
    expect(r.stdout).toContain("Too large to upload");
  });

  it("failing tests and builds exit 1 with a Doctor hint", async () => {
    const d = foundryDir();
    const t = await run(["test"], ctx({ cwd: d, run: fakeRunner({ "forge test": 1 }).run }));
    expect(t.code).toBe(1);
    expect(t.stdout).toContain("shipyard doctor");
    const b = await run(["compile"], ctx({ cwd: d, run: fakeRunner({ "forge build": 1 }).run }));
    expect(b.code).toBe(1);
    expect(b.stdout).toContain("forge build failed");
  });

  it("outside a project it points to create-me-dapp", async () => {
    const r = await run(["test"], ctx());
    expect(r.code).toBe(1);
    expect(r.stdout).toContain("npx create-me-dapp");
  });
});
