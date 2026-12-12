import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { ContractFactory, JsonRpcProvider, Wallet } from "ethers";
import { DirectSecp256k1HdWallet } from "@cosmjs/proto-signing";
import { GasPrice, calculateFee, type StdFee } from "@cosmjs/stargate";
import { SigningCosmWasmClient } from "@cosmjs/cosmwasm-stargate";
import { BECH32_PREFIX, GAS_PRICE_UMEC, NETWORK_FEE_UMEC, RestClient, TESTNET, evmProvider, explorerEvmTx, explorerTx, toMe1 } from "@shipyard-me/sdk";
import { CliError, type Context } from "../context.ts";
import type { Output } from "../output.ts";
import { detectProject, foundryArtifact, wasmArtifacts, type Project } from "../project.ts";
import { compile, doctorHint } from "./build.ts";

export interface DeployOptions {
  network?: string;
  /** Solidity contract name, or wasm artifact name for CosmWasm */
  contract?: string;
  /** JSON: constructor args array (Solidity) or instantiate message (CosmWasm) */
  args?: string;
  label?: string;
  /** confirm without a prompt */
  yes?: boolean;
  /** EVM JSON-RPC override (must still report chain 400) */
  rpc?: string;
}

export interface DeploymentRecord {
  name: string;
  kind: "solidity" | "cosmwasm";
  address: string;
  txHash: string;
  /** For an EVM deploy: the Cosmos transaction that carried it (what the explorer shows). */
  cosmosTxHash?: string;
  codeId?: number;
  deployer: string;
  network: string;
  chainId: string | number;
  deployedAt: string;
  explorer: string;
}

/** Minimal CosmWasm signing surface, so tests can fake the chain. */
export interface CosmWasmDeployer {
  address: string;
  chainId(): Promise<string>;
  upload(wasm: Uint8Array): Promise<{ codeId: number; txHash: string }>;
  instantiate(codeId: number, msg: unknown, label: string): Promise<{ address: string; txHash: string }>;
}

export interface Deployers {
  evm?: (rpc: string) => JsonRpcProvider;
  cosmwasm?: (rpc: string, mnemonic: string) => Promise<CosmWasmDeployer>;
}

/**
 * The fee for `gas` on ME: gas price 0.02umec with a 1.4 safety margin, and never under
 * 10,000 umec. ME refuses any transaction below that floor ("fee must greater than or equal
 * 10000umec"), which CosmJS's "auto" fee does not know about.
 */
export function meFee(gas: number): StdFee {
  const fee = calculateFee(Math.ceil(gas * 1.4), GasPrice.fromString(`${GAS_PRICE_UMEC}umec`));
  if (BigInt(fee.amount[0]!.amount) >= NETWORK_FEE_UMEC) return fee;
  return { ...fee, amount: [{ denom: "umec", amount: NETWORK_FEE_UMEC.toString() }] };
}

/**
 * Retries a read-only network step after "fetch failed". ME's RPC gateway now and then drops a
 * connection; on Dec 8 the first connect after a long build failed this way several times.
 * Never use this for a step that broadcasts.
 */
export async function withRetry<T>(step: () => Promise<T>, tries = 3, waitMs = 2000): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await step();
    } catch (e) {
      if (i >= tries || !/fetch failed/i.test((e as Error).message)) throw e;
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }
}

export async function connectCosmWasm(rpc: string, mnemonic: string): Promise<CosmWasmDeployer> {
  const wallet = await DirectSecp256k1HdWallet.fromMnemonic(mnemonic, { prefix: BECH32_PREFIX });
  const [account] = await wallet.getAccounts();
  const client = await withRetry(() => SigningCosmWasmClient.connectWithSigner(rpc, wallet, { gasPrice: GasPrice.fromString(`${GAS_PRICE_UMEC}umec`) }));
  return {
    address: account!.address,
    chainId: () => client.getChainId(),
    async upload(wasm) {
      const r = await client.upload(account!.address, wasm, "auto");
      return { codeId: r.codeId, txHash: r.transactionHash };
    },
    async instantiate(codeId, msg, label) {
      const sender = account!.address;
      const value = { sender, admin: sender, codeId: BigInt(codeId), label, msg: new TextEncoder().encode(JSON.stringify(msg)), funds: [] };
      const gas = await client.simulate(sender, [{ typeUrl: "/cosmwasm.wasm.v1.MsgInstantiateContract", value }], "");
      const r = await client.instantiate(sender, codeId, msg as Record<string, unknown>, label, meFee(gas), { admin: sender });
      return { address: r.contractAddress, txHash: r.transactionHash };
    },
  };
}

function parseArgs(raw: string | undefined, fallback: unknown): unknown {
  if (raw === undefined) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    throw new CliError("--args must be JSON", "INPUT", `For example --args '["0x...", 1]' or --args '{"min_level":"one"}'`);
  }
}

/**
 * shipyard deploy (CLI-04). Refuses mainnet, refuses when tests fail, asks to confirm, and
 * appends to deployments.json.
 */
export async function deploy(ctx: Context, opts: DeployOptions = {}, deployers: Deployers = {}): Promise<Output> {
  const netName = opts.network ?? ctx.net.name;
  if (netName !== "testnet" || ctx.net.name !== "testnet") {
    throw new CliError("Shipyard deploys to ME testnet only", "REFUSED_MAINNET", "Mainnet deploys are out of scope; use --network testnet.");
  }
  const project = detectProject(ctx.cwd);

  ctx.log("Running tests before deploying...");
  const t = await ctx.run(project.kind === "foundry" ? "forge" : "cargo", ["test"], { cwd: project.root });
  if (t.code !== 0) throw new CliError("tests failed; nothing was deployed", "REFUSED_TESTS_FAILED", doctorHint(t.output));

  ctx.log("Compiling...");
  const built = await compile(ctx);
  if (built.ok === false) throw new CliError("build output is not deployable", "BUILD_FAILED", built.text);

  const record = project.kind === "foundry" ? await deploySolidity(ctx, project, opts, deployers) : await deployCosmWasm(ctx, project, opts, deployers);
  if (!record) return { json: { deployed: false, reason: "cancelled" }, text: "Cancelled. Nothing was deployed.", ok: false };

  const file = join(project.root, "deployments.json");
  const all: { deployments: DeploymentRecord[] } = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { deployments: [] };
  all.deployments.push(record);
  writeFileSync(file, JSON.stringify(all, null, 2) + "\n");

  return {
    json: { deployed: true, ...record },
    text: [
      `Deployed ${record.name} to ME testnet`,
      `Address  ${record.address}`,
      ...(record.codeId !== undefined ? [`Code ID  ${record.codeId}`] : []),
      `Tx       ${record.txHash}`,
      `Explorer ${record.explorer}`,
      "Saved to deployments.json",
    ].join("\n"),
  };
}

async function confirmOrRefuse(ctx: Context, opts: DeployOptions, summary: string[]): Promise<boolean> {
  ctx.log(summary.join("\n"));
  if (opts.yes) return true;
  if (!ctx.confirm) {
    throw new CliError("deploy needs confirmation", "REFUSED_NO_CONFIRM", "Run in a terminal to answer the prompt, or pass --yes.");
  }
  return ctx.confirm("Deploy now?");
}

async function deploySolidity(ctx: Context, p: Project, opts: DeployOptions, deployers: Deployers): Promise<DeploymentRecord | null> {
  if (!opts.contract) throw new CliError("which contract?", "INPUT", "Pass --contract <Name>, for example --contract OneHumanOneVotePoll");
  const key = ctx.env.SHIPYARD_EVM_KEY ?? ctx.env.PRIVATE_KEY;
  if (!key) throw new CliError("no deployer key", "NO_KEY", "Set SHIPYARD_EVM_KEY (a testnet key funded from the faucet) in .env.");
  const rpc = opts.rpc ?? ctx.net.evmRpc ?? TESTNET.evmRpc!;
  const provider = deployers.evm?.(rpc) ?? evmProvider(rpc, undefined, { cacheTimeout: -1 });
  const chainId = Number((await provider.getNetwork()).chainId);
  if (chainId !== TESTNET.evmChainId) {
    throw new CliError(`RPC reports chain ${chainId}, not ME testnet (400)`, "REFUSED_CHAIN", "Shipyard only deploys to ME testnet EVM, chain 400.");
  }
  const art = foundryArtifact(p.root, opts.contract);
  const args = parseArgs(opts.args, []) as unknown[];
  if (!Array.isArray(args)) throw new CliError("--args for Solidity is a JSON array of constructor arguments", "INPUT");
  const wallet = new Wallet(key, provider);
  const ok = await confirmOrRefuse(ctx, opts, [
    `Network   ME testnet (EVM chain ${chainId})`,
    `Contract  ${opts.contract}`,
    `Deployer  ${wallet.address}`,
    `Args      ${JSON.stringify(args)}`,
  ]);
  if (!ok) return null;
  const factory = new ContractFactory(art.abi as never, art.bytecode, wallet);
  const c = await factory.deploy(...args);
  const txHash = c.deploymentTransaction()!.hash;
  await c.waitForDeployment();
  const address = await c.getAddress();
  const cosmosTxHash = await cosmosHashFor(ctx, txHash);
  return {
    name: opts.contract,
    kind: "solidity",
    address,
    txHash,
    ...(cosmosTxHash ? { cosmosTxHash } : {}),
    deployer: wallet.address,
    network: "testnet",
    chainId,
    deployedAt: new Date().toISOString(),
    explorer: explorerEvmTx(ctx.net, cosmosTxHash, toMe1(address)),
  };
}

async function deployCosmWasm(ctx: Context, p: Project, opts: DeployOptions, deployers: Deployers): Promise<DeploymentRecord | null> {
  const mnemonic = ctx.env.SHIPYARD_MNEMONIC;
  if (!mnemonic) throw new CliError("no deployer mnemonic", "NO_KEY", "Set SHIPYARD_MNEMONIC (a testnet me1 account, coin type 118) in .env.");
  const wasm = wasmArtifacts(p.root);
  const want = opts.contract?.replace(/-/g, "_");
  const pick = want ? wasm.find((w) => w.name === want) : wasm.length === 1 ? wasm[0] : undefined;
  if (!pick) {
    throw new CliError("which contract?", "INPUT", `Pass --contract with one of: ${wasm.map((w) => w.name).join(", ") || "(none built)"}`);
  }
  const msg = parseArgs(opts.args, undefined);
  if (msg === undefined || typeof msg !== "object" || Array.isArray(msg)) {
    throw new CliError("--args must be the instantiate message as a JSON object", "INPUT");
  }
  const client = await (deployers.cosmwasm ?? connectCosmWasm)(ctx.net.rpc, mnemonic);
  const chainId = await client.chainId();
  if (chainId !== TESTNET.chainId) {
    throw new CliError(`node reports ${chainId}, not ME testnet (${TESTNET.chainId})`, "REFUSED_CHAIN");
  }
  const label = opts.label ?? `${pick.name} via shipyard`;
  const ok = await confirmOrRefuse(ctx, opts, [
    `Network   ME testnet (${chainId})`,
    `Contract  ${basename(pick.path)} (${(pick.bytes / 1024).toFixed(0)} KB)`,
    `Deployer  ${client.address}`,
    `Message   ${JSON.stringify(msg)}`,
  ]);
  if (!ok) return null;
  const up = await client.upload(new Uint8Array(readFileSync(pick.path)));
  ctx.log(`Uploaded code ${up.codeId} (${up.txHash})`);
  const inst = await client.instantiate(up.codeId, msg, label);
  return {
    name: pick.name,
    kind: "cosmwasm",
    address: inst.address,
    txHash: inst.txHash,
    codeId: up.codeId,
    deployer: client.address,
    network: "testnet",
    chainId,
    deployedAt: new Date().toISOString(),
    explorer: explorerTx(ctx.net, inst.txHash),
  };
}

/**
 * The explorer cannot open 0x transaction hashes, so find the Cosmos transaction that carried
 * the EVM one. The node indexes it a moment after the block; null if it never shows up.
 */
export async function cosmosHashFor(ctx: Context, evmHash: string, tries = 3): Promise<string | null> {
  const rest = new RestClient(ctx.net, { fetch: ctx.fetch });
  for (let i = 0; i < tries; i++) {
    try {
      const h = await rest.cosmosHashForEvmTx(evmHash);
      if (h) return h;
    } catch {
      return null;
    }
    if (i < tries - 1) await new Promise((r) => setTimeout(r, 1500));
  }
  return null;
}
