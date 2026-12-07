import { describe, expect, it } from "vitest";
import { doctorApi } from "../src/doctor.ts";

describe("doctorApi (POST /diagnose)", () => {
  it("sends the error and normalizes the answer", async () => {
    let sent: { url: string; body: unknown } | undefined;
    const fetch = (async (url: string, init: RequestInit) => {
      sent = { url, body: JSON.parse(String(init.body)) };
      return Response.json({ rule: "GAS_PRICE", cause: "Gas price below 0.02umec", fix: ["Set gas price 0.02umec"], sources: ["me-hub/app.go"] });
    }) as typeof globalThis.fetch;
    const d = await doctorApi("https://doctor.test/api/", fetch)({ error: "insufficient fee" });
    expect(sent).toEqual({ url: "https://doctor.test/diagnose", body: { error: "insufficient fee", source: "mcp" } });
    expect(d).toEqual({ rule: "GAS_PRICE", cause: "Gas price below 0.02umec", fix: ["Set gas price 0.02umec"], sources: ["me-hub/app.go"], known: true });
  });

  it("treats unknown as not known, and errors as errors", async () => {
    const unknown = (async () => Response.json({ cause: "unknown" })) as unknown as typeof fetch;
    expect((await doctorApi("https://d.test", unknown)({ error: "x" })).known).toBe(false);
    const down = (async () => new Response("busy", { status: 503 })) as unknown as typeof fetch;
    await expect(doctorApi("https://d.test", down)({ error: "x" })).rejects.toThrow("503");
    await expect(doctorApi("https://d.test", down)({ path: "/p" })).rejects.toThrow("pass error");
  });
});
