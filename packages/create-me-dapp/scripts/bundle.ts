// Copies the template sources from the repo into templates/ before publishing (pnpm prepack),
// so the package works outside the repo. Only the files the templates need are copied.
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { RUST_KIT, TEMPLATES } from "../src/catalogue.ts";
import { listFiles } from "../src/source.ts";
import { solidityFiles } from "../src/solidity.ts";

const pkg = fileURLToPath(new URL("..", import.meta.url));
const repo = resolve(pkg, "..", "..");
const out = join(pkg, "templates");

const files = new Set<string>(["Cargo.toml", "Cargo.lock", "rust-toolchain.toml", ".cargo/config.toml", "contracts/solidity/foundry.toml"]);
for (const crate of [RUST_KIT.folder, ...TEMPLATES.flatMap((t) => (t.rust ? [t.rust.crate] : []))]) {
  for (const f of listFiles(repo, `contracts/cosmwasm/${crate}`)) files.add(f);
}
for (const t of TEMPLATES) {
  if (!t.solidity) continue;
  for (const f of solidityFiles(repo, t.solidity)) files.add(`contracts/solidity/${f}`);
}
for (const lib of ["forge-std", "openzeppelin-contracts"]) {
  const p = `contracts/solidity/lib/${lib}/package.json`;
  if (existsSync(join(repo, p))) files.add(p);
}

rmSync(out, { recursive: true, force: true });
for (const f of [...files].sort()) {
  const dest = join(out, ...f.split("/"));
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(join(repo, ...f.split("/")), dest);
}
console.log(`templates/: ${files.size} files`);
