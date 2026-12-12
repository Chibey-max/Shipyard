import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { NETWORK_REFERENCE, TRAPS } from "./reference.ts";
import { TOOLS, type ServerDeps } from "./tools.ts";

export const INSTRUCTIONS = `Shipyard builds on ME Network testnet. Start from a template (list_templates, scaffold_project), run_tests, then deploy.
deploy refuses mainnet and failing tests, and needs confirm: true, which you set only after the user approves the exact deploy.
MEC has 8 decimals. Only an ACTIVE ME ID counts. Read shipyard://network and shipyard://traps instead of guessing facts.
When a call fails, use the doctor tool before changing code.`;

export function createServer(deps: ServerDeps, version = "0.1.5"): McpServer {
  const server = new McpServer({ name: "shipyard", version }, { instructions: INSTRUCTIONS });
  for (const t of TOOLS) {
    server.registerTool(t.name, { title: t.title, description: t.description, inputSchema: t.input, annotations: t.annotations }, (args: Record<string, unknown>) =>
      t.handler(args ?? {}, deps),
    );
  }
  server.registerResource(
    "network",
    "shipyard://network",
    { title: "ME network reference", description: "Chain IDs, endpoints, decimals, fees and ME ID facts", mimeType: "application/json" },
    async (uri) => ({ contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(NETWORK_REFERENCE, null, 2) }] }),
  );
  server.registerResource(
    "traps",
    "shipyard://traps",
    { title: "ME traps", description: "Mistakes that break a first ME app, with fixes", mimeType: "text/markdown" },
    async (uri) => ({ contents: [{ uri: uri.href, mimeType: "text/markdown", text: TRAPS }] }),
  );
  return server;
}
