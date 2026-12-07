import { Wallet, hexlify, randomBytes } from "ethers";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { createApp } from "../src/app.ts";
import type { Config } from "../src/config.ts";
import { HubClient } from "../src/hub.ts";
import { toMe1 } from "../src/address.ts";
import { adr36SignBytes, cosmosAddress, ownershipMessage } from "../src/ownership.ts";
import { TEST_KEYS } from "./vector.ts";

export const REGISTRY = "0x00000000000000000000000000000000000E1D01";
export const TRANSFER_TO = toMe1("0x000000000000000000000000000000000000beef");
export const NOW = 1_790_000_000; // unix seconds

export interface FakeMeId {
  did: string;
  status?: string;
  kycLevel?: string | number;
  sub_account?: string;
}

/** In-memory ME Hub REST: ME IDs by me1 address and bank-send transactions. */
export class FakeHub {
  ids = new Map<string, FakeMeId>();
  txs: unknown[] = [];
  down = false;
  calls: string[] = [];

  setMeId(address: string, id: FakeMeId) {
    this.ids.set(toMe1(address), id);
  }

  addTransfer(from: string, to: string, umec: bigint, memo: string, time: number, code = 0) {
    this.txs.push({
      txhash: hexlify(randomBytes(32)).slice(2).toUpperCase(),
      height: "123",
      code,
      timestamp: new Date(time * 1000).toISOString(),
      tx: {
        body: {
          memo,
          messages: [
            {
              "@type": "/cosmos.bank.v1beta1.MsgSend",
              from_address: toMe1(from),
              to_address: toMe1(to),
              amount: [{ denom: "umec", amount: umec.toString() }],
            },
          ],
        },
      },
    });
  }

  fetch: typeof fetch = async (input) => {
    const url = new URL(String(input));
    this.calls.push(url.pathname + url.search);
    if (this.down) throw new TypeError("fetch failed");
    if (url.pathname === "/metaearth/did/did") {
      const id = this.ids.get(url.searchParams.get("address") ?? "");
      if (!id) {
        return Response.json({ code: 2, message: "rpc error: code = Unknown desc = DID not found", details: [] }, { status: 500 });
      }
      return Response.json({
        info: {
          did: id.did,
          address: url.searchParams.get("address"),
          pubkey: "",
          status: id.status ?? "DID_STATUS_ACTIVE",
          regionId: "",
          kycLevel: id.kycLevel ?? "KYC_LEVEL_ONE",
          sub_account: id.sub_account ?? "",
        },
      });
    }
    if (url.pathname === "/cosmos/tx/v1beta1/txs") return Response.json({ tx_responses: this.txs, total: String(this.txs.length) });
    if (url.pathname === "/cosmos/base/tendermint/v1beta1/node_info") return Response.json({ default_node_info: {} });
    return new Response("not found", { status: 404 });
  };
}

export function testConfig(over: Partial<Config> = {}): Config {
  return {
    signerKey: TEST_KEYS[0],
    signerName: "test",
    hubRest: "https://hub.test",
    evmRpc: "http://127.0.0.1:8545",
    chainId: 400,
    registry: REGISTRY,
    transferAddress: TRANSFER_TO,
    relayerKey: null,
    proofTtlSeconds: 30 * 86_400,
    maxRequestAgeSeconds: 900,
    allowedOrigins: ["*"],
    rateLimit: { perIpPerMinute: 1000, perAddressPerMinute: 1000 },
    port: 0,
    ...over,
  };
}

/** Three independent signers, each with its own key and its own hub client. */
export function signerApps(hub: FakeHub, over: Partial<Config> = {}, logs: string[] = []) {
  return TEST_KEYS.map((key, i) =>
    createApp({
      config: testConfig({ signerKey: key, signerName: `s${i}`, ...over }),
      hub: new HubClient("https://hub.test", hub.fetch),
      wallet: new Wallet(key),
      log: (event, fields) => logs.push(JSON.stringify({ event, ...fields })),
      now: () => NOW * 1000,
    }),
  );
}

export function newNonce(): string {
  return hexlify(randomBytes(32));
}

export async function post(app: { request: (p: string, i?: RequestInit) => Response | Promise<Response> }, path: string, body: unknown, headers: Record<string, string> = {}) {
  const res = await app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as any };
}

/** A MetaMask user: signs the ownership message with personal_sign. */
export async function metamaskRequest(wallet: { address: string; signMessage(m: string): Promise<string> }, extra: Record<string, unknown> = {}) {
  const nonce = newNonce();
  const issuedAt = NOW - 5;
  const signature = await wallet.signMessage(ownershipMessage(wallet.address, nonce, issuedAt));
  return { address: wallet.address, nonce, issuedAt, proof: { type: "personal_sign", signature }, ...extra };
}

/** A Keplr user with a Cosmos secp256k1 key: signs with signArbitrary (ADR-36). */
export function keplrAccount() {
  const priv = secp256k1.utils.randomSecretKey();
  const pub = secp256k1.getPublicKey(priv, true);
  const address = cosmosAddress(pub);
  return {
    address,
    sign(message: string) {
      const sig = secp256k1.sign(sha256(adr36SignBytes(address, message)), priv, { prehash: false });
      return {
        signature: Buffer.from(sig).toString("base64"),
        pubKey: Buffer.from(pub).toString("base64"),
      };
    },
  };
}
