#!/usr/bin/env node
// Builds the @shipyard-me/contracts npm package (SOL-07) into dist/npm. Run `forge build` first.
//
//   forge build && node scripts/build-npm.mjs && (cd dist/npm && npm publish --access public)
//
// Layout: the .sol files sit at the package root, so contracts import
// "@shipyard-me/contracts/MeIdGated.sol"; templates under templates/; ABIs under abi/;
// testnet addresses under deployments/.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "dist", "npm");
const VERSION = process.env.CONTRACTS_VERSION ?? "0.1.0";

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "abi"), { recursive: true });

const contracts = [];
function copySol(fromDir, toDir) {
  for (const f of readdirSync(fromDir, { withFileTypes: true })) {
    const from = join(fromDir, f.name);
    if (f.isDirectory()) copySol(from, join(toDir, f.name));
    else if (f.name.endsWith(".sol")) {
      mkdirSync(toDir, { recursive: true });
      cpSync(from, join(toDir, f.name));
      contracts.push(f.name.replace(/\.sol$/, ""));
    }
  }
}
copySol(join(root, "src"), out);

const abis = [];
for (const file of contracts) {
  const dir = join(root, "out", `${file}.sol`);
  if (!existsSync(dir)) throw new Error(`missing ${dir}: run forge build first`);
  for (const a of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const name = a.replace(/\.json$/, "");
    const { abi, bytecode } = JSON.parse(readFileSync(join(dir, a), "utf8"));
    if (!abi?.length) continue; // structs and constants only
    writeFileSync(join(out, "abi", a), JSON.stringify({ contractName: name, abi, bytecode: bytecode?.object ?? "0x" }, null, 2) + "\n");
    abis.push(name);
  }
}

cpSync(join(root, "deployments"), join(out, "deployments"), { recursive: true });
cpSync(join(root, "README.md"), join(out, "README.md"));
cpSync(join(root, "..", "..", "LICENSE"), join(out, "LICENSE"));

const pkg = {
  name: "@shipyard-me/contracts",
  version: VERSION,
  description: "ME ID Kit for Solidity: MeIdRegistry (2 of 3 attesters), MeIdGated modifiers and templates for ME Network",
  license: "MIT",
  repository: { type: "git", url: "https://github.com/Chibey-max/Shipyard", directory: "contracts/solidity" },
  keywords: ["me-network", "metaearth", "me-id", "solidity", "identity", "sybil-resistance"],
  files: ["*.sol", "templates", "abi", "deployments", "README.md", "LICENSE"],
  // Exact: 5.1.0 is the last OpenZeppelin release that compiles for Paris without mcopy.
  dependencies: { "@openzeppelin/contracts": "5.1.0" },
  publishConfig: { access: "public" },
};
writeFileSync(join(out, "package.json"), JSON.stringify(pkg, null, 2) + "\n");
console.log(`@shipyard-me/contracts ${VERSION} in ${out}: ${contracts.length} Solidity files, ABIs for ${abis.join(", ")}`);
