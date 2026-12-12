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

describe("rulesThenApi (the server's default doctor)", () => {
  it("answers known traps from the rules, offline", async () => {
    const { rulesThenApi } = await import("../src/doctor.ts");
    const api = async () => {
      throw new Error("the API must not be called for a known trap");
    };
    const d = await rulesThenApi(api)({ error: "Querier system error: Unsupported query type: 'Stargate queries are disabled'" });
    expect(d).toMatchObject({ rule: "STARGATE_OFF", known: true });
    expect(d.evidence).toEqual(["Stargate queries are disabled"]);
  });

  it("scans a project folder", async () => {
    const { mkdtempSync, writeFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const { tmpdir } = await import("node:os");
    const { rulesThenApi } = await import("../src/doctor.ts");
    const dir = mkdtempSync(join(tmpdir(), "mcp-doctor-"));
    writeFileSync(join(dir, "foundry.toml"), '[profile.default]\nsolc = "0.8.24"\nevm_version = "cancun"\n');
    const d = await rulesThenApi()({ path: dir });
    expect(d.rule).toBe("EVM_TARGET");
    expect(d.evidence![0]).toContain("foundry.toml:3");
  });

  it("asks the API only for errors no rule knows, and is unsure without one", async () => {
    const { rulesThenApi } = await import("../src/doctor.ts");
    let asked = "";
    const api = async (q: { error?: string }) => ((asked = q.error!), { cause: "Another tx used that sequence", fix: ["Retry"], sources: ["x"], known: true });
    expect((await rulesThenApi(api)({ error: "account sequence mismatch" })).cause).toBe("Another tx used that sequence");
    expect(asked).toBe("account sequence mismatch");
    expect((await rulesThenApi()({ error: "account sequence mismatch" })).known).toBe(false);
  });
});
