#!/usr/bin/env node
// In the repo: runs the TypeScript source through tsx. From npm (no src/ shipped): runs the built dist/.
import { existsSync } from "node:fs";

if (existsSync(new URL("../src/main.ts", import.meta.url))) {
  const { register } = await import("tsx/esm/api");
  register();
  await import("../src/main.ts");
} else {
  await import("../dist/main.js");
}
