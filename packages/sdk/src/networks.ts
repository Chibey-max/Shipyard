/** ME Network endpoints and constants (docs/project-spec.md, Network reference). */
export interface Network {
  name: "testnet" | "mainnet";
  /** Cosmos chain ID */
  chainId: string;
  /** EVM chain ID, or null where it is not confirmed */
  evmChainId: number | null;
  rest: string;
  rpc: string;
  evmRpc: string | null;
  explorer: string;
  /** testnet only */
  faucet: string | null;
}

export const TESTNET: Network = {
  name: "testnet",
  chainId: "mechain_400-1",
  evmChainId: 400,
  rest: "https://beta-hub-1317.explorer-testnet.me",
  rpc: "https://beta-hub-26657.explorer-testnet.me",
  evmRpc: "https://beta-hub-8545.explorer-testnet.me",
  explorer: "https://www.explorer-testnet.me",
  faucet: "https://www.mec.me/en-US/faucet",
};

/** Read-only. Port 11317 is the real Hub; 1317 on the same host answers for an old chain. */
export const MAINNET: Network = {
  name: "mainnet",
  chainId: "me-chain",
  evmChainId: null,
  rest: "http://118.175.0.247:11317",
  rpc: "http://118.175.0.247:16657",
  evmRpc: null,
  explorer: "https://explorer.mec.me",
  faucet: null,
};

export const NETWORKS = { testnet: TESTNET, mainnet: MAINNET } as const;

export function network(name: string = "testnet"): Network {
  const n = (NETWORKS as Record<string, Network>)[name];
  if (!n) throw new Error(`unknown network "${name}"; use testnet or mainnet`);
  return n;
}

export const DENOM = "umec";
/** MEC has 8 decimals, not 6 and not 18. */
export const DECIMALS = 8;
export const BECH32_PREFIX = "me";
/** Cosmos key path for me1 accounts (not Ethereum's 60). */
export const HD_PATH = "m/44'/118'/0'/0/0";
export const GAS_PRICE_UMEC = 0.02;
export const NETWORK_FEE_UMEC = 10_000n;
export const DEFAULT_GAS_LIMIT = 500_000;

/**
 * Explorer links. The explorer is a single-page app routed as `/:lang/transactions/:hash` and
 * `/:lang/accountDetails/:address` (read from its route table, Dec 7 2026). Its search only
 * takes 64-hex Cosmos hashes and me1 addresses. The language segment changed from `en_US` to
 * `en-US` on Dec 11 2026; the old form now shows "Page Not Found".
 */
const EXPLORER_LANG = "en-US";

export function explorerTx(net: Network, hash: string): string {
  return `${net.explorer}/${EXPLORER_LANG}/transactions/${hash.replace(/^0x/i, "").toUpperCase()}?netType=hub`;
}

/** Pass an me1 address: the explorer does not resolve 0x addresses. */
export function explorerAddress(net: Network, address: string): string {
  return `${net.explorer}/${EXPLORER_LANG}/accountDetails/${address}`;
}

/**
 * The explorer cannot open an EVM (0x) transaction hash. Resolve it to the Cosmos hash with
 * `RestClient.cosmosHashForEvmTx` and link that with `explorerTx`; this links the address
 * page (`me1...`) of the contract or account instead.
 */
export function explorerEvmTx(net: Network, cosmosHash: string | null, fallbackMe1: string): string {
  return cosmosHash ? explorerTx(net, cosmosHash) : explorerAddress(net, fallbackMe1);
}
