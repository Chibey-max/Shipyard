import { describe, expect, it } from "vitest";
import { requestJson } from "../src/index.ts";

const flaky = (failures: number) => {
  let calls = 0;
  const f = (async () => {
    calls++;
    if (calls <= failures) throw new TypeError("fetch failed");
    return Response.json({ ok: true });
  }) as typeof fetch;
  return { f, calls: () => calls };
};

describe("requestJson", () => {
  it("retries a read once after a network failure", async () => {
    const n = flaky(1);
    expect((await requestJson("https://hub.test/x", {}, { fetch: n.f })).body).toEqual({ ok: true });
    expect(n.calls()).toBe(2);
  });

  it("gives up after the retry", async () => {
    const n = flaky(5);
    await expect(requestJson("https://hub.test/x", {}, { fetch: n.f })).rejects.toMatchObject({ code: "UNREACHABLE" });
    expect(n.calls()).toBe(2);
  });

  it("never retries a write", async () => {
    const n = flaky(1);
    await expect(requestJson("https://hub.test/x", { method: "POST", body: "{}" }, { fetch: n.f })).rejects.toMatchObject({ code: "UNREACHABLE" });
    expect(n.calls()).toBe(1);
  });
});
