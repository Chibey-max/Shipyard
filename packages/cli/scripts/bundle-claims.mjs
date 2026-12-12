// Copies evidence/claims.json and evidence/verify-snapshot.json into dist/verify/, so
// `npx @shipyard-me/cli verify` works outside a clone of the repo.
import { copyFileSync, mkdirSync } from "node:fs";

const out = new URL("../dist/verify/", import.meta.url);
mkdirSync(out, { recursive: true });
for (const name of ["claims.json", "verify-snapshot.json"]) {
  copyFileSync(new URL(`../../../evidence/${name}`, import.meta.url), new URL(name, out));
}
console.log("bundled claims and snapshot into dist/verify/");
