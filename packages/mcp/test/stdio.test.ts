import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

describe("shipyard-mcp over stdio", () => {
  it("starts from the bin, lists 12 tools and answers a call", async () => {
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL("../bin/shipyard-mcp.mjs", import.meta.url))],
      stderr: "pipe",
    });
    const client = new Client({ name: "stdio-test", version: "0" });
    await client.connect(transport);
    try {
      expect(client.getInstructions()).toContain("confirm: true");
      expect((await client.listTools()).tools).toHaveLength(12);
      const r = await client.callTool({ name: "convert_address", arguments: { address: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8" } });
      expect(r.structuredContent).toEqual({ me1: "me1wzvhjux9rqfdcwspp37srdgwp5tac7wgc9jya3", evm: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8" });
      // doctor works out of the box: the rules answer known traps without the API
      const d = await client.callTool({ name: "doctor", arguments: { error: "feature `edition2024` is required" } });
      expect((d.structuredContent as { rule: string }).rule).toBe("RUST_EDITION");
    } finally {
      await client.close();
    }
  }, 30_000);
});
