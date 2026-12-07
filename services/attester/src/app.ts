import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { Wallet } from "ethers";
import { isAccount, toMe1 } from "./address.ts";
import { attest, AttestError, type AttesterDeps } from "./attest.ts";
import { loadConfig, type Config } from "./config.ts";
import { HubClient } from "./hub.ts";
import { createLogger, type Logger } from "./log.ts";
import { ownershipMessage, transferChallenge, umecToMec } from "./ownership.ts";
import { RateLimiter } from "./ratelimit.ts";
import { Relayer, RelayError } from "./relayer.ts";

export const VERSION = "0.1.0";

export interface AppDeps {
  config: Config;
  hub: HubClient;
  wallet: Wallet;
  relayer?: Relayer | null;
  log?: Logger;
  now?: () => number;
}

function clientIp(c: Context): string {
  return (
    c.req.header("cf-connecting-ip") ??
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
    c.req.header("x-real-ip") ??
    "unknown"
  );
}

export function createApp(deps: AppDeps) {
  const { config, hub, wallet } = deps;
  const log = deps.log ?? createLogger();
  const now = deps.now ?? Date.now;
  const ipLimit = new RateLimiter(config.rateLimit.perIpPerMinute, 60_000, now);
  const addressLimit = new RateLimiter(config.rateLimit.perAddressPerMinute, 60_000, now);
  const attesterDeps: AttesterDeps = {
    wallet,
    hub,
    chainId: config.chainId,
    registry: config.registry,
    transferAddress: config.transferAddress,
    proofTtlSeconds: config.proofTtlSeconds,
    maxRequestAgeSeconds: config.maxRequestAgeSeconds,
    now,
  };

  const app = new Hono();
  app.use("*", cors({ origin: config.allowedOrigins.includes("*") ? "*" : config.allowedOrigins }));

  const limited = (c: Context, address?: string): Response | null => {
    const wait = Math.max(ipLimit.hit(clientIp(c)), address ? addressLimit.hit(toMe1(address)) : 0);
    if (wait === 0) return null;
    log("rate_limited", { route: c.req.path, address });
    c.header("retry-after", String(wait));
    return c.json({ error: { code: "RATE_LIMITED", message: `too many requests; try again in ${wait}s` } }, 429);
  };

  /** ATT-05: used by the website's "signer down" state. */
  app.get("/health", async (c) => {
    const deep = c.req.query("deep") === "1";
    const hubOk = deep ? await hub.ping() : undefined;
    return c.json(
      {
        ok: hubOk !== false,
        signer: wallet.address,
        name: config.signerName,
        chainId: config.chainId,
        registry: config.registry,
        transfer: config.transferAddress !== null,
        relayer: deps.relayer?.wallet.address ?? null,
        hub: hubOk === undefined ? "not checked" : hubOk ? "ok" : "down",
        version: VERSION,
      },
      hubOk === false ? 503 : 200,
    );
  });

  /** What the wallet must sign, or send for ME Pass. Deterministic: every signer answers the same. */
  app.get("/challenge", (c) => {
    const address = c.req.query("address") ?? "";
    const nonce = (c.req.query("nonce") ?? "").toLowerCase();
    const issuedAt = Number(c.req.query("issuedAt"));
    if (!isAccount(address) || !/^0x[0-9a-f]{64}$/.test(nonce) || !Number.isInteger(issuedAt)) {
      return c.json({ error: { code: "BAD_REQUEST", message: "address, nonce and issuedAt are required" } }, 400);
    }
    const t = transferChallenge(address, nonce, issuedAt);
    return c.json({
      message: ownershipMessage(address, nonce, issuedAt),
      transfer: config.transferAddress
        ? {
            to: config.transferAddress,
            amountUmec: t.amountUmec.toString(),
            amountMec: umecToMec(t.amountUmec),
            memo: t.memo,
            expiresAt: t.expiresAt,
          }
        : null,
    });
  });

  app.post("/attest", async (c) => {
    let body: any;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: { code: "BAD_REQUEST", message: "body must be JSON" } }, 400);
    }
    const address = isAccount(body?.address) ? body.address : undefined;
    const blocked = limited(c, address);
    if (blocked) return blocked;
    const started = now();
    try {
      const res = await attest(body, attesterDeps);
      log("attested", {
        address,
        subject: res.attestation.subject,
        level: res.attestation.kycLevel,
        txHash: res.txHash,
        ms: now() - started,
      });
      return c.json(res);
    } catch (e) {
      if (e instanceof AttestError) {
        log("refused", { address, code: e.code });
        return c.json({ error: { code: e.code, message: e.message, ...e.details } }, e.status as 400);
      }
      log("error", { address, code: "INTERNAL" });
      return c.json({ error: { code: "INTERNAL", message: "internal error" } }, 500);
    }
  });

  app.post("/relay", async (c) => {
    if (!deps.relayer) return c.json({ error: { code: "RELAY_DISABLED", message: "this signer does not relay" } }, 404);
    const blocked = limited(c);
    if (blocked) return blocked;
    let body: any;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: { code: "BAD_REQUEST", message: "body must be JSON" } }, 400);
    }
    try {
      const { txHash, signers } = await deps.relayer.submit(body?.attestation, body?.signatures);
      log("relayed", { subject: body.attestation.subject, txHash });
      return c.json({ txHash, signers });
    } catch (e) {
      if (e instanceof RelayError) {
        log("relay_refused", { subject: body?.attestation?.subject, code: e.code });
        const status = e.code === "SUBMIT_FAILED" ? 502 : 400;
        return c.json({ error: { code: e.code, message: e.message } }, status);
      }
      log("error", { code: "INTERNAL", route: "/relay" });
      return c.json({ error: { code: "INTERNAL", message: "internal error" } }, 500);
    }
  });

  return app;
}

/** Builds the app from environment variables (Node, Cloudflare Workers and Vercel all use this). */
export function createAppFromEnv(env: Record<string, string | undefined>) {
  const config = loadConfig(env);
  return createApp({
    config,
    hub: new HubClient(config.hubRest),
    wallet: new Wallet(config.signerKey),
    relayer: config.relayerKey ? new Relayer(config.relayerKey, config.evmRpc, config.chainId, config.registry) : null,
  });
}
