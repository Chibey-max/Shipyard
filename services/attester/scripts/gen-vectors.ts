// Writes the EIP-712 cross-test vector shared by the attester tests and the Foundry tests.
// Run: pnpm --filter @shipyard-me/attester vectors
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildVector } from "../test/vector.ts";

const out = fileURLToPath(new URL("../../../contracts/solidity/test/vectors/attestation.json", import.meta.url));
writeFileSync(out, JSON.stringify(await buildVector(), null, 2) + "\n");
console.log(`wrote ${out}`);
