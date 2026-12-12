// The Doctor API (DOC-07): POST /diagnose for the website, CLI, MCP server and bot, and GET /health.
import { existsSync } from "node:fs";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { ChainTools, type DiagnoseRequest } from "@shipyard-me/doctor";
import { TESTNET } from "@shipyard-me/sdk";
import { answer, type DoctorDeps } from "./answer.ts";
import { groqChat, groqKeys } from "./groq.ts";
import { Budget, FREE_TIER } from "./limits.ts";
import { Store } from "./store.ts";

export const VERSION = "0.1.0";
const MAX_BODY = 40_000;

export function createApp(deps: DoctorDeps & { now?: () => number }) {
  const app = new Hono();
  app.use("*", cors({ origin: "*", allowMethods: ["GET", "POST", "OPTIONS"], allowHeaders: ["content-type"] }));

  app.get("/", (c) => c.json({ service: "shipyard-doctor", version: VERSION, endpoints: ["POST /diagnose", "GET /health"] }));

  app.get("/health", (c) => {
    const index = deps.store.stats();
    return c.json({ ok: index.chunks > 0, version: VERSION, index, ai: deps.chat ? "groq" : "off", budget: deps.budget.status() });
  });

  app.post("/diagnose", async (c) => {
    const ip = c.req.header("x-forwarded-for")?.split(",")[0]?.trim() || c.req.header("cf-connecting-ip") || "local";
    if (!deps.budget.allowIp(ip)) return c.json({ state: "busy" }, 429);
    const raw = await c.req.text();
    if (raw.length > MAX_BODY) return c.json({ state: "invalid", message: "That is too long. Send the error and at most a few hundred lines of code." }, 400);
    let req: DiagnoseRequest;
    try {
      req = JSON.parse(raw) as DiagnoseRequest;
    } catch {
      return c.json({ state: "invalid", message: "Send JSON: { mode, error, tx, code }." }, 400);
    }
    if (req.mode !== undefined && !["error", "tx", "code"].includes(req.mode)) return c.json({ state: "invalid", message: "mode must be error, tx or code." }, 400);
    try {
      const r = await answer(req, deps);
      // logs carry the outcome only, never the pasted error or code
      console.log(JSON.stringify({ event: "diagnose", source: req.source ?? "unknown", mode: req.mode ?? "error", state: r.body.state, via: "via" in r.body ? r.body.via : undefined }));
      return c.json(r.body, r.status as 200);
    } catch (e) {
      console.log(JSON.stringify({ event: "diagnose_error", message: (e as Error).message.slice(0, 200) }));
      return c.json({ state: "invalid", message: "The ME testnet did not answer. Try again in a minute." }, 503);
    }
  });

  return app;
}

/** Wires the app from the environment: GROQ_API_KEY and GROQ_API_KEY_1 to _9, DOCTOR_INDEX (default data/index.sqlite). */
export function createAppFromEnv(env: NodeJS.ProcessEnv) {
  const file = env.DOCTOR_INDEX ?? new URL("../data/index.sqlite", import.meta.url).pathname;
  if (!existsSync(file)) throw new Error(`no knowledge index at ${file}; run pnpm build-index first`);
  const withUa: typeof fetch = (url, init) => fetch(url, { ...init, headers: { ...(init?.headers as Record<string, string>), "user-agent": `shipyard-doctor/${VERSION}` } });
  const keys = groqKeys(env);
  // each Groq account has its own daily allowance, so the daily budget grows with the keys
  const n = Math.max(1, keys.length);
  return createApp({
    store: new Store(file),
    budget: new Budget({ ...FREE_TIER, perDay: FREE_TIER.perDay * n, tokensPerDay: FREE_TIER.tokensPerDay * n }),
    chat: keys.length ? groqChat(keys) : undefined,
    tools: new ChainTools({ net: TESTNET, fetch: withUa }),
  });
}
