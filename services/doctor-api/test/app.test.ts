import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { Budget } from "../src/limits.ts";
import { Store } from "../src/store.ts";

function app(budget = new Budget()) {
  const store = new Store();
  store.insert([{ source: "me-hub", path: "a.go", url: "u", text: "a.go\nfixed deposit" }]);
  store.setMeta("builtAt", "2026-12-11T12:00:00Z");
  return createApp({ store, budget });
}

const post = (a: ReturnType<typeof app>, body: unknown, headers: Record<string, string> = {}) =>
  a.request("/diagnose", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });

describe("Doctor API (DOC-07)", () => {
  it("answers in the website's shape, with the flat fields older clients read", async () => {
    const res = await post(app(), { mode: "error", error: "Stargate queries are disabled", source: "web" });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ state: "answered", via: "rules", diagnosis: { rule: "STARGATE_OFF" }, known: true, rule: "STARGATE_OFF", fix: expect.any(Array) });
  });

  it("accepts the MCP server's { error, source } body", async () => {
    const res = await post(app(), { error: "Stargate queries are disabled", source: "mcp" });
    expect(await res.json()).toMatchObject({ known: true, rule: "STARGATE_OFF" });
  });

  it("rejects bad JSON, bad modes and empty input with 400", async () => {
    const a = app();
    expect((await post(a, "{not json")).status).toBe(400);
    expect((await post(a, { mode: "poem" })).status).toBe(400);
    const empty = await post(a, { mode: "error", error: "" });
    expect(empty.status).toBe(400);
    expect(await empty.json()).toMatchObject({ state: "invalid" });
    expect((await post(a, { error: "x".repeat(50_000) })).status).toBe(400);
  });

  it("is busy for an IP over its per-minute limit", async () => {
    const a = app(new Budget({ perMinute: 30, perDay: 1000, tokensPerDay: 1, perIpPerMinute: 1 }));
    expect((await post(a, { error: "Stargate queries are disabled" }, { "x-forwarded-for": "9.9.9.9" })).status).toBe(200);
    const busy = await post(a, { error: "Stargate queries are disabled" }, { "x-forwarded-for": "9.9.9.9" });
    expect(busy.status).toBe(429);
    expect(await busy.json()).toEqual({ state: "busy" });
  });

  it("reports the index and budget on /health", async () => {
    const res = await app().request("/health");
    expect(await res.json()).toMatchObject({ ok: true, ai: "off", index: { chunks: 1, files: 1, sources: { "me-hub": 1 }, builtAt: "2026-12-11T12:00:00Z" }, budget: { requestsToday: 0 } });
  });

  it("allows the website to call it from the browser", async () => {
    const res = await app().request("/diagnose", { method: "OPTIONS", headers: { origin: "https://shipyard.example", "access-control-request-method": "POST" } });
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
  });
});
