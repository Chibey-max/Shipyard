import { RestClient, TESTNET, explorerTx, isAddressLike, readMeId, toMe1, type Fetch, type Network } from "@shipyard-me/sdk";

/**
 * DOC-03: read-only chain tools Doctor's AI layer calls while it diagnoses, so it checks the chain
 * instead of assuming. Each tool has a JSON schema for function calling (Groq, OpenAI format).
 */
export interface ChainToolDef {
  name: string;
  description: string;
  parameters: { type: "object"; properties: Record<string, unknown>; required: string[]; additionalProperties: false };
}

const address = { type: "string", description: "me1... or 0x... address" };

export const CHAIN_TOOLS: ChainToolDef[] = [
  {
    name: "tx_lookup",
    description: "A Cosmos transaction by hash: success or failure code, codespace, raw log, gas and explorer link.",
    parameters: { type: "object", properties: { hash: { type: "string", description: "64 hex characters" } }, required: ["hash"], additionalProperties: false },
  },
  {
    name: "chain_params",
    description: "Chain ID and key parameters: staking (bond denom), bank, and wasm upload access.",
    parameters: { type: "object", properties: {}, required: [], additionalProperties: false },
  },
  {
    name: "me_id_lookup",
    description: "ME ID status and level for an address. Not found means no ME ID; only active counts.",
    parameters: { type: "object", properties: { address }, required: ["address"], additionalProperties: false },
  },
  {
    name: "node_info",
    description: "Node network (chain ID), app version, git commit and Cosmos SDK version, plus latest height.",
    parameters: { type: "object", properties: {}, required: [], additionalProperties: false },
  },
  {
    name: "balance",
    description: "Spendable balance in umec (8 decimals) for an address.",
    parameters: { type: "object", properties: { address }, required: ["address"], additionalProperties: false },
  },
  {
    name: "evm_chain_id",
    description: "The EVM chain ID the JSON-RPC endpoint reports (testnet should be 400).",
    parameters: { type: "object", properties: {}, required: [], additionalProperties: false },
  },
];

export interface ChainToolOptions {
  net?: Network;
  fetch?: Fetch;
}

export class ChainTools {
  readonly net: Network;
  private readonly rest: RestClient;

  constructor(private readonly opts: ChainToolOptions = {}) {
    this.net = opts.net ?? TESTNET;
    this.rest = new RestClient(this.net, { fetch: opts.fetch });
  }

  async txLookup(hash: string) {
    const t = await this.rest.tx(hash);
    return { hash: t.hash, height: t.height, ok: t.ok, code: t.code, codespace: t.codespace, rawLog: t.rawLog.slice(0, 500), gasUsed: t.gasUsed, gasWanted: t.gasWanted, explorer: explorerTx(this.net, t.hash) };
  }

  async chainParams() {
    const [node, params] = await Promise.all([this.rest.nodeInfo(), this.rest.chainParams()]);
    return { chainId: node.network, expectedChainId: this.net.chainId, ...params };
  }

  async meIdLookup(addr: string) {
    if (!isAddressLike(addr)) throw new Error(`not an address: ${addr}`);
    const id = await readMeId(addr, this.net, { fetch: this.opts.fetch });
    return { address: id.address, status: id.status, level: id.level, verified: id.status === "active", subAccount: id.subAccount || null };
  }

  async nodeInfo() {
    const [n, height] = await Promise.all([this.rest.nodeInfo(), this.rest.latestHeight()]);
    return { ...n, latestHeight: height, expectedChainId: this.net.chainId, matches: n.network === this.net.chainId };
  }

  async balance(addr: string) {
    const b = await this.rest.balance(toMe1(addr));
    return { address: b.address, umec: b.umec.toString() };
  }

  async evmChainId() {
    if (!this.net.evmRpc) throw new Error(`no EVM RPC known for ${this.net.name}`);
    const res = await (this.opts.fetch ?? fetch)(this.net.evmRpc, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json()) as { result?: string; error?: { message?: string } };
    if (!body.result) throw new Error(`eth_chainId failed: ${body.error?.message ?? res.status}`);
    const id = Number(body.result);
    return { evmChainId: id, expected: this.net.evmChainId, matches: id === this.net.evmChainId };
  }

  /** Dispatch by tool name, for an AI tool-calling loop. */
  async run(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
    switch (name) {
      case "tx_lookup":
        return this.txLookup(String(args.hash ?? ""));
      case "chain_params":
        return this.chainParams();
      case "me_id_lookup":
        return this.meIdLookup(String(args.address ?? ""));
      case "node_info":
        return this.nodeInfo();
      case "balance":
        return this.balance(String(args.address ?? ""));
      case "evm_chain_id":
        return this.evmChainId();
      default:
        throw new Error(`unknown chain tool ${name}`);
    }
  }
}
