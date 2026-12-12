import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { createServer } from "../src/server.ts";
import type { ServerDeps } from "../src/tools.ts";
import { fakeRunner, tempDir } from "../../cli/test/helpers.ts";

export { fakeRunner, mockFetch, tempDir } from "../../cli/test/helpers.ts";

/** A real MCP client talking to the server in memory. */
export async function connect(over: Partial<ServerDeps> = {}) {
  const deps: ServerDeps = { env: {}, cwd: tempDir(), run: fakeRunner().run, log: () => {}, ...over };
  const server = createServer(deps);
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test", version: "0" });
  await Promise.all([server.connect(a), client.connect(b)]);
  const callTool = async (name: string, args: Record<string, unknown> = {}) => {
    const r = (await client.callTool({ name, arguments: args })) as CallToolResult;
    const text = r.content.map((c) => (c.type === "text" ? c.text : "")).join("\n");
    return { ...r, text, data: (r.structuredContent ?? {}) as Record<string, any> };
  };
  return { client, deps, callTool };
}
