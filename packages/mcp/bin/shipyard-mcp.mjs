#!/usr/bin/env node
// stdio MCP server for ME Network. stdout carries the protocol; logs go to stderr.
// In the repo: runs the TypeScript source through tsx. From npm (no src/ shipped): runs the built dist/.
import { existsSync } from "node:fs";

let entry;
if (existsSync(new URL("../src/main.ts", import.meta.url))) {
  const { register } = await import("tsx/esm/api");
  register();
  entry = await import("../src/main.ts");
} else {
  entry = await import("../dist/main.js");
}
await entry.main();
