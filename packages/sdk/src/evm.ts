import { JsonRpcProvider } from "ethers";
import { toEvm } from "./address.ts";
import { ShipyardError } from "./errors.ts";
import { TESTNET, type Network } from "./networks.ts";
import { evmProvider } from "./provider.ts";

/** ME Hub's EVM JSON-RPC. Read-only helpers; deploys go through the CLI. */
export class EvmClient {
  readonly provider: JsonRpcProvider;

  constructor(readonly net: Network = TESTNET, provider?: JsonRpcProvider) {
    if (!provider && !net.evmRpc) throw new ShipyardError("INPUT", `no EVM endpoint known for ${net.name}`);
    this.provider = provider ?? evmProvider(net.evmRpc!, net.evmChainId ?? undefined, { staticNetwork: net.evmChainId !== null });
  }

  /** Asks the node (eth_chainId). getNetwork() would only echo the static network we configured. */
  async chainId(): Promise<number> {
    return Number(await this.provider.send("eth_chainId", []));
  }

  /** Native balance in the EVM's base unit, as the node reports it. */
  async balanceWei(address: string): Promise<bigint> {
    return this.provider.getBalance(toEvm(address));
  }

  async isContract(address: string): Promise<boolean> {
    return (await this.provider.getCode(toEvm(address))) !== "0x";
  }

  async receipt(hash: string) {
    return this.provider.getTransactionReceipt(hash);
  }
}
