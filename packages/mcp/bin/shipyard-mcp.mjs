#!/usr/bin/env node
// stdio MCP server for ME Network. stdout carries the protocol; logs go to stderr.
import { register } from "tsx/esm/api";

register();
const { main } = await import("../src/main.ts");
await main();
