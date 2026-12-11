import { describe, expect, it } from "vitest";
import { apiAnswer, evaluate, loadCases, localAnswer, summary } from "../scripts/eval.ts";
import { RULE_IDS } from "../src/types.ts";

describe("Doctor test set and eval (DOC-06)", () => {
  const cases = loadCases();

  it("has 30 cases, each with an origin and a valid expected answer", () => {
    expect(cases).toHaveLength(30);
    expect(new Set(cases.map((c) => c.id)).size).toBe(30);
    for (const c of cases) {
      expect([...RULE_IDS, "unknown"]).toContain(c.expect);
      expect(c.origin.length).toBeGreaterThan(5);
      expect(c.error.length).toBeGreaterThan(10);
    }
  });

  it("the rules engine scores at least 24 of 30 with no wrong answers", async () => {
    const r = await evaluate(cases, localAnswer);
    expect(r.correct).toBeGreaterThanOrEqual(24);
    expect(r.wrong).toBe(0);
    expect(summary(r)).toMatch(/^\d+ of 30 correct, \d+ answered unknown, 0 wrong$/);
  });

  it("scores declines as unknown and other rules as wrong", async () => {
    const two = [
      { id: 1, expect: "GAS_PRICE", origin: "t", error: "a" },
      { id: 2, expect: "FAUCET", origin: "t", error: "b" },
      { id: 3, expect: "unknown", origin: "t", error: "c" },
    ];
    const answers: Record<string, string> = { a: "GAS_PRICE", b: "unknown", c: "DECIMALS" };
    const r = await evaluate(two, async (e) => answers[e]!);
    expect([r.correct, r.unknown, r.wrong]).toEqual([1, 1, 1]);
  });

  it("can score the Doctor API (POST /diagnose)", async () => {
    const fetch = (async (_u: URL, init: RequestInit) => {
      const { error } = JSON.parse(String(init.body));
      if (/sequence/.test(error)) return Response.json({ cause: "Another tx used this sequence", sources: ["cosmos-sdk/x/auth/ante"] });
      if (/fee/.test(error)) return Response.json({ rule: "GAS_PRICE", cause: "x" });
      return Response.json({ cause: "unknown", known: false });
    }) as unknown as typeof globalThis.fetch;
    const answer = apiAnswer("https://doctor.test", fetch);
    expect(await answer("insufficient fee")).toBe("GAS_PRICE");
    expect(await answer("account sequence mismatch")).toBe("answered");
    expect(await answer("???")).toBe("unknown");
    const r = await evaluate([{ id: 1, expect: "unknown", origin: "t", error: "account sequence mismatch" }], answer);
    expect(r.correct).toBe(1);
  });

  it("waits and retries when the API is busy", async () => {
    let calls = 0;
    const waits: number[] = [];
    const busyOnce = (async () => (++calls === 1 ? new Response("{}", { status: 429 }) : Response.json({ rule: "GAS_PRICE" }))) as unknown as typeof globalThis.fetch;
    expect(await apiAnswer("https://doctor.test", busyOnce, async (ms) => void waits.push(ms))("insufficient fee")).toBe("GAS_PRICE");
    expect(waits).toEqual([15_000]);
  });
});
