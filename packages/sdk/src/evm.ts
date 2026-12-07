import { JsonRpcProvider } from "ethers";
import { toEvm } from "./address.ts";
import { ShipyardError } from "./errors.ts";
import { TESTNET, type Network } from "./networks.ts";
import { evmProvider } from "./provider.ts";

/** The EVM reports MEC with 18 decimals; the bank module with 8. */
export const WEI_PER_UMEC = 10_000_000_000n;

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

  /** Native balance in the EVM's base unit: 18 decimals, so 1 umec = 10^10 wei (checked on testnet). */
  async balanceWei(address: string): Promise<bigint> {
    return this.provider.getBalance(toEvm(address));
  }

  /** The same balance in umec (8 decimals), as the bank module reports it. */
  async balanceUmec(address: string): Promise<bigint> {
    return (await this.balanceWei(address)) / WEI_PER_UMEC;
  }

  async isContract(address: string): Promise<boolean> {
    return (await this.provider.getCode(toEvm(address))) !== "0x";
  }

  async receipt(hash: string) {
    return this.provider.getTransactionReceipt(hash);
  }
}
