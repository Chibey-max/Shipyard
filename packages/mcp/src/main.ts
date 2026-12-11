import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { defaultRunner } from "@shipyard-me/cli";
import { DEFAULT_DOCTOR_URL } from "@shipyard-me/doctor";
import { doctorApi, rulesThenApi } from "./doctor.ts";
import { createServer } from "./server.ts";

/**
 * Starts shipyard-mcp on stdio. Keys come from the environment (SHIPYARD_EVM_KEY, SHIPYARD_MNEMONIC, SHIPYARD_SIGNERS).
 * Doctor asks the hosted API for errors no rule knows; SHIPYARD_DOCTOR_URL points it elsewhere, "off" keeps it offline.
 */
export async function main(env: NodeJS.ProcessEnv = process.env): Promise<void> {
  const log = (l: string) => process.stderr.write(`[shipyard-mcp] ${l}\n`);
  const server = createServer({
    env,
    cwd: process.cwd(),
    run: defaultRunner,
    log,
    doctor: rulesThenApi(env.SHIPYARD_DOCTOR_URL === "off" ? undefined : doctorApi(env.SHIPYARD_DOCTOR_URL || DEFAULT_DOCTOR_URL)),
  });
  await server.connect(new StdioServerTransport());
  log("ready on stdio (ME testnet)");
}
