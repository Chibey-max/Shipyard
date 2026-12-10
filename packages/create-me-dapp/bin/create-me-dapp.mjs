#!/usr/bin/env node
// In the Shipyard repo this runs the TypeScript source through tsx. The published package has no
// src/, only the compiled dist/, so it starts without a TypeScript loader.
import { existsSync } from "node:fs";

if (existsSync(new URL("../src/main.ts", import.meta.url))) {
  const { register } = await import("tsx/esm/api");
  register();
  await import("../src/main.ts");
} else {
  await import("../dist/main.js");
}
