#!/usr/bin/env node
// stdio MCP server for ME Network. stdout carries the protocol; logs go to stderr.
// In the repo: runs the TypeScript source through tsx. From npm (no src/ shipped): runs the built dist/.
import { existsSync } from "node:fs";

// ME's CosmJS libraries load ESM-only code that older Node cannot require; say so instead of crashing.
if (Number(process.versions.node.split(".")[0]) < 22) {
  console.error(`shipyard-mcp needs Node 22 or newer; this is Node ${process.versions.node}. Install it from https://nodejs.org or with: nvm install 22`);
  process.exit(1);
}

let entry;
if (existsSync(new URL("../src/main.ts", import.meta.url))) {
  const { register } = await import("tsx/esm/api");
  register();
  entry = await import("../src/main.ts");
} else {
  entry = await import("../dist/main.js");
}
await entry.main();
