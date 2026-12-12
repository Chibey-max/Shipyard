import { isAccount, isEvm } from "./address.ts";

export interface Config {
  /** hex private key of this signer (testnet only) */
  signerKey: string;
  /** short label for /health, for example "render", "vercel", "cloudflare" */
  signerName: string;
  hubRest: string;
  evmRpc: string;
  chainId: number;
  registry: string;
  /** me1 address that receives ME Pass micro-transfers; unset disables that path */
  transferAddress: string | null;
  /** hex private key of the relayer wallet; unset disables POST /relay */
  relayerKey: string | null;
  /** proof lifetime (PRD: 30 days) */
  proofTtlSeconds: number;
  /** how old a request's issuedAt may be */
  maxRequestAgeSeconds: number;
  allowedOrigins: string[];
  rateLimit: { perIpPerMinute: number; perAddressPerMinute: number };
  port: number;
}

export const TESTNET = {
  hubRest: "https://beta-hub-1317.explorer-testnet.me",
  evmRpc: "https://beta-hub-8545.explorer-testnet.me",
  chainId: 400,
  explorer: "https://www.explorer-testnet.me",
} as const;

function need(env: Record<string, string | undefined>, key: string): string {
  const v = env[key];
  if (!v) throw new Error(`${key} is required`);
  return v;
}

export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const registry = need(env, "REGISTRY_ADDRESS");
  if (!isEvm(registry)) throw new Error("REGISTRY_ADDRESS must be a 0x address");
  const transferAddress = env.TRANSFER_ADDRESS || null;
  if (transferAddress && !isAccount(transferAddress)) throw new Error("TRANSFER_ADDRESS must be a me1 address");
  const chainId = Number(env.CHAIN_ID ?? TESTNET.chainId);
  if (chainId !== TESTNET.chainId && env.ALLOW_NON_TESTNET !== "1") {
    throw new Error(`CHAIN_ID ${chainId} is not ME testnet (400); Shipyard never signs for mainnet funds`);
  }
  return {
    signerKey: need(env, "SIGNER_PRIVATE_KEY"),
    signerName: env.SIGNER_NAME ?? "signer",
    hubRest: env.HUB_REST ?? TESTNET.hubRest,
    evmRpc: env.EVM_RPC ?? TESTNET.evmRpc,
    chainId,
    registry,
    transferAddress,
    relayerKey: env.RELAYER_PRIVATE_KEY || null,
    proofTtlSeconds: Number(env.PROOF_TTL_DAYS ?? 30) * 86_400,
    maxRequestAgeSeconds: Number(env.MAX_REQUEST_AGE_SECONDS ?? 900),
    allowedOrigins: (env.ALLOWED_ORIGINS ?? "*").split(",").map((s) => s.trim()),
    rateLimit: {
      perIpPerMinute: Number(env.RATE_LIMIT_IP_PER_MIN ?? 30),
      perAddressPerMinute: Number(env.RATE_LIMIT_ADDRESS_PER_MIN ?? 10),
    },
    port: Number(env.PORT ?? 8787),
  };
}
