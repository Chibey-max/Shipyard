import { existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { z } from "zod";
import { keccak256, toUtf8Bytes } from "ethers";
import type { CallToolResult, ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";
import { LEVEL_NAMES, RestClient, isAddressLike, network, readMeId, toEvm, type Fetch } from "@shipyard-me/sdk";
import { attest, balance, compile, convert, deploy, meid, test, tx, CliError, type Context, type Deployers, type Output, type Runner } from "@shipyard-me/cli";
import { TEMPLATES, findTemplate, type Language } from "./templates.ts";
import type { Diagnose } from "./doctor.ts";
import { toError, toResult } from "./format.ts";

export interface ServerDeps {
  env: NodeJS.ProcessEnv;
  /** project paths are resolved against this */
  cwd: string;
  fetch?: Fetch;
  run: Runner;
  log: (line: string) => void;
  doctor?: Diagnose;
  deployers?: Deployers;
}

export interface ToolDef {
  name: string;
  title: string;
  description: string;
  input: z.ZodRawShape;
  annotations: ToolAnnotations;
  handler: (args: Record<string, unknown>, deps: ServerDeps) => Promise<CallToolResult>;
}

const net = z.enum(["testnet", "mainnet"]).optional().describe("Default testnet. Mainnet is read-only.");
const address = z.string().min(1).describe("me1... or 0x... (the same 20 bytes)");
const path = z.string().optional().describe("Project folder, absolute or relative to the server's folder. Default: the server's folder.");
const READ: ToolAnnotations = { readOnlyHint: true, openWorldHint: true };
const LOCAL: ToolAnnotations = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

function ctxFor(deps: ServerDeps, a: { network?: unknown; path?: unknown }): Context {
  return {
    net: network(typeof a.network === "string" ? a.network : (deps.env.SHIPYARD_NETWORK ?? "testnet")),
    cwd: resolve(deps.cwd, typeof a.path === "string" ? a.path : "."),
    env: deps.env,
    fetch: deps.fetch,
    run: deps.run,
    confirm: null,
    log: deps.log,
  };
}

/** Runs a CLI command and turns its Output or error into a tool result. */
async function call(fn: () => Promise<Output>, opts?: { suggestDoctor?: boolean }): Promise<CallToolResult> {
  try {
    return toResult(await fn(), opts);
  } catch (e) {
    return toError(e, opts);
  }
}

export const TOOLS: ToolDef[] = [
  {
    name: "me_id_lookup",
    title: "ME ID lookup",
    description:
      "ME ID level, status, DID and linked sub-account for an address. Only an active ME ID counts. A linked 0x sub-account reads as no ME ID: look up the main me1 address.",
    input: { address, network: net },
    annotations: READ,
    handler: (a, deps) =>
      call(async () => {
        const addr = String(a.address);
        if (!isAddressLike(addr)) throw new CliError("give a me1 or 0x address", "INPUT");
        const c = ctxFor(deps, a);
        const id = await readMeId(addr, c.net, { fetch: deps.fetch });
        const verified = id.status === "active";
        const didHash = id.did ? keccak256(toUtf8Bytes(id.did)) : null;
        const lines = [`${id.address} (${toEvm(id.address)}) on ${c.net.name}`];
        if (id.status === "none") lines.push("No ME ID. If this is a sub-account, look up its main me1 address. Testnet ME IDs: " + c.net.faucet);
        else lines.push(`ME ID: L${id.level} ${LEVEL_NAMES[id.level] ?? ""}, ${id.status}${verified ? "" : " (does not count as verified)"}`);
        if (didHash) lines.push(`DID hash ${didHash} (oneHumanOneSeat key)`);
        if (id.subAccount) lines.push(`Linked sub-account ${id.subAccount}`);
        return {
          text: lines.join("\n"),
          json: { network: c.net.name, address: id.address, evm: toEvm(id.address), status: id.status, level: id.level, verified, did: id.did || null, didHash, subAccount: id.subAccount || null },
        };
      }),
  },
  {
    name: "get_balance",
    title: "Balance",
    description: "Balance in MEC (8 decimals: 1 MEC = 100,000,000 umec) for a me1 or 0x address.",
    input: { address, network: net },
    annotations: READ,
    handler: (a, deps) => call(() => balance(ctxFor(deps, a), String(a.address))),
  },
  {
    name: "get_tx",
    title: "Transaction",
    description: "Result, gas, messages and explorer link for a Cosmos transaction hash. A failed transaction suggests a Doctor check.",
    input: { hash: z.string().min(1).describe("Transaction hash (64 hex characters)"), network: net },
    annotations: READ,
    handler: (a, deps) => call(() => tx(ctxFor(deps, a), String(a.hash))),
  },
  {
    name: "chain_query",
    title: "ME Hub query",
    description:
      "GET an allow-listed ME Hub REST path: /cosmos/bank|auth|staking|distribution|gov|base/tendermint|tx, /cosmwasm/wasm/v1/, /metaearth/. Read-only.",
    input: { path: z.string().startsWith("/").describe("REST path with query string, e.g. /cosmos/base/tendermint/v1beta1/node_info"), network: net },
    annotations: READ,
    handler: (a, deps) =>
      call(async () => {
        const c = ctxFor(deps, a);
        const body = await new RestClient(c.net, { fetch: deps.fetch }).query(String(a.path));
        const text = JSON.stringify(body);
        return { json: { network: c.net.name, path: a.path, body }, text: text.length > 1200 ? `${text.slice(0, 1200)}...` : text };
      }),
  },
  {
    name: "convert_address",
    title: "Convert address",
    description: "me1 to 0x and back. They are the same 20 bytes, so this never needs a key.",
    input: { address },
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: (a, deps) => call(() => convert(ctxFor(deps, a), String(a.address)), { suggestDoctor: false }),
  },
  {
    name: "list_templates",
    title: "List templates",
    description: "Tested ME contract templates to start from. Fill in a template and make small edits; do not write contracts from scratch.",
    input: {},
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async () => ({
      content: [{ type: "text", text: TEMPLATES.map((t) => `${t.id} (${t.languages.join(", ")}): ${t.name}. ${t.summary}`).join("\n") }],
      structuredContent: { templates: TEMPLATES },
    }),
  },
  {
    name: "scaffold_project",
    title: "Scaffold project",
    description: "Create a project from a template with create-me-dapp: contracts with the ME ID Kit wired in, tests, and testnet settings.",
    input: {
      template: z.enum(TEMPLATES.map((t) => t.id) as [string, ...string[]]),
      name: z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/, "lowercase letters, digits and dashes").describe("Project folder name"),
      language: z.enum(["rust", "solidity"]).optional().describe("Default: the template's first language"),
      dir: z.string().optional().describe("Parent folder. Default: the server's folder."),
    },
    annotations: LOCAL,
    handler: (a, deps) =>
      call(async () => {
        const t = findTemplate(String(a.template))!;
        const lang = (a.language as string | undefined) ?? t.languages[0]!;
        if (!t.languages.includes(lang as never)) throw new CliError(`${t.id} comes in ${t.languages.join(", ")}, not ${lang}`, "INPUT");
        const parent = resolve(deps.cwd, typeof a.dir === "string" ? a.dir : ".");
        const target = join(parent, String(a.name));
        if (existsSync(target)) throw new CliError(`${target} already exists`, "INPUT", "Pick another name.");
        const args = ["-y", "create-me-dapp@latest", String(a.name), "--template", t.id, "--lang", lang, "--network", "testnet", "--yes"];
        const r = await deps.run("npx", args, { cwd: parent, env: deps.env });
        if (r.code !== 0 || !existsSync(target)) throw new CliError(`create-me-dapp failed (exit ${r.code})`, "SCAFFOLD_FAILED", r.output.split("\n").slice(-5).join("\n"));
        const deployArgs = t.instantiate[lang as Language];
        return {
          json: { path: target, template: t.id, language: lang, requirement: t.requirement, instantiate: deployArgs },
          text: `Created ${target} from ${t.name} (${lang}).\nNext: run_tests with path "${target}", then deploy. Deploy args look like ${deployArgs}.`,
        };
      }),
  },
  {
    name: "compile",
    title: "Compile",
    description: "forge build, or cargo wasm build plus wasm-opt -Oz --signext-lowering. Warns when a wasm is over 800 KB.",
    input: { path },
    annotations: LOCAL,
    handler: (a, deps) => call(() => compile(ctxFor(deps, a))),
  },
  {
    name: "run_tests",
    title: "Run tests",
    description: "forge test or cargo test in the project. Deploy refuses until these pass.",
    input: { path },
    annotations: LOCAL,
    handler: (a, deps) => call(() => test(ctxFor(deps, a))),
  },
  {
    name: "deploy",
    title: "Deploy to testnet",
    description:
      "Deploy to ME testnet. Refuses mainnet and refuses when tests fail. Needs confirm: true, which you may only set after showing the user the contract, args and network and they said yes.",
    input: {
      path,
      contract: z.string().optional().describe("Solidity contract name, or wasm name for CosmWasm"),
      args: z.unknown().optional().describe("Constructor args array (Solidity) or instantiate message object (CosmWasm)"),
      label: z.string().optional(),
      network: net,
      confirm: z.boolean().optional().describe("true only after the user approved this exact deploy"),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    handler: (a, deps) =>
      call(async () => {
        try {
          return await deploy(
            ctxFor(deps, a),
            {
              contract: a.contract as string | undefined,
              args: a.args === undefined ? undefined : JSON.stringify(a.args),
              label: a.label as string | undefined,
              yes: a.confirm === true,
            },
            deps.deployers,
          );
        } catch (e) {
          if (e instanceof CliError && e.code === "REFUSED_NO_CONFIRM") {
            throw new CliError(
              "tests pass and the build is ready, but nothing was deployed",
              e.code,
              `Show the user the contract, args and network (${a.network ?? "testnet"}), ask them, and call deploy again with confirm: true only if they say yes.`,
            );
          }
          throw e;
        }
      }),
  },
  {
    name: "attest",
    title: "ME ID attestation",
    description:
      "Get a 2 of 3 signed ME ID attestation for MeIdRegistry. method wallet signs with the configured key; method transfer returns a tiny MEC transfer for the user to send, then call again with the returned session.",
    input: {
      address,
      subject: z.string().optional().describe("0x account to vouch for (required when address is me1)"),
      main: z.string().optional().describe("Main me1 address when address is its linked sub-account"),
      minLevel: z.number().int().min(1).max(5).optional(),
      method: z.enum(["wallet", "transfer"]).optional().describe("Default wallet"),
      session: z.object({ nonce: z.string(), issuedAt: z.number().int() }).optional().describe("From a pending transfer result"),
      relay: z.boolean().optional().describe("Also submit it to MeIdRegistry through the relayer"),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    handler: async (a, deps) => {
      const transfer = a.method === "transfer";
      const r = await call(() =>
        attest(ctxFor(deps, a), String(a.address), {
          subject: a.subject as string | undefined,
          main: a.main as string | undefined,
          minLevel: a.minLevel as number | undefined,
          transfer,
          wait: false,
          session: a.session as { nonce: string; issuedAt: number } | undefined,
          relay: a.relay === true,
        }),
        // a pending transfer is not a failure
        { suggestDoctor: !transfer },
      );
      return r;
    },
  },
  {
    name: "doctor",
    title: "Doctor",
    description: "Diagnose an ME error message or failed command output: cause, fix steps and sources. Says unknown rather than guess.",
    input: {
      error: z.string().optional().describe("Error text, log line or failed command output"),
      path: z.string().optional().describe("Project folder to scan for ME traps"),
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
    handler: async (a, deps) => {
      try {
        if (!a.error && !a.path) throw new CliError("give error text, a project path, or both", "INPUT");
        if (!deps.doctor) throw new CliError("Doctor is not configured", "DOCTOR_UNAVAILABLE", "Set SHIPYARD_DOCTOR_URL to the Doctor API.");
        const p = typeof a.path === "string" ? resolve(deps.cwd, a.path) : undefined;
        const d = await deps.doctor({ error: a.error as string | undefined, path: p });
        const lines = d.known ? [`Cause: ${d.cause}`] : ["Doctor is not sure. No rule or source matched, so it will not guess."];
        if (d.rule) lines[0] += ` [${d.rule}]`;
        d.fix.forEach((f, i) => lines.push(`${i + 1}. ${f}`));
        if (d.evidence?.length) lines.push(`Evidence: ${d.evidence.join(" | ")}`);
        if (d.sources.length) lines.push(`Sources: ${d.sources.join(", ")}`);
        return { content: [{ type: "text", text: lines.join("\n") }], structuredContent: { ...d } };
      } catch (e) {
        return toError(e, { suggestDoctor: false });
      }
    },
  },
];
