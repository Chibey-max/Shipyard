import { describe, expect, it } from "vitest";
import { ChainTools } from "../src/chain.ts";
import { diagnoseRules, flatten, type DiagnoseResponse } from "../src/answer.ts";
import { DoctorBusyError, askDoctor, doctorApi } from "../src/client.ts";

const HASH = "AB".repeat(32);

function hub(tx: unknown): typeof fetch {
  return (async (input: string | URL) => {
    const url = new URL(String(input));
    if (url.pathname.startsWith("/cosmos/tx/v1beta1/txs/")) {
      return tx ? Response.json({ tx_response: tx }) : Response.json({ code: 5, message: "tx not found" }, { status: 404 });
    }
    if (url.pathname.endsWith("/node_info")) return Response.json({ default_node_info: { network: "mechain_400-1" }, application_version: {} });
    if (url.pathname.endsWith("/blocks/latest")) return Response.json({ block: { header: { height: "5788440" } } });
    return Response.json({ message: "Not Found" }, { status: 404 });
  }) as typeof fetch;
}

const failedTx = { txhash: HASH, height: "77", code: 13, codespace: "sdk", raw_log: "insufficient fees; got: 1umec required: 10000umec", gas_used: "1", gas_wanted: "2" };

describe("diagnoseRules (the shared rules layer)", () => {
  it("answers a known error from the rules, with live chain facts", async () => {
    const r = await diagnoseRules({ error: "Querier system error: Unsupported query type: 'Stargate queries are disabled'" }, { tools: new ChainTools({ fetch: hub(null) }) });
    expect(r).toMatchObject({ state: "answered", via: "rules", diagnosis: { rule: "STARGATE_OFF" } });
    expect(r.state === "answered" && r.facts).toEqual([
      { label: "Chain", value: "mechain_400-1" },
      { label: "Latest block", value: "5,788,440" },
    ]);
  });

  it("says unknown when no rule matches, and works offline", async () => {
    const r = await diagnoseRules({ error: "account sequence mismatch, expected 7, got 6" });
    expect(r).toMatchObject({ state: "unknown", via: "rules", facts: [], input: "account sequence mismatch, expected 7, got 6" });
  });

  it("scans pasted code", async () => {
    const r = await diagnoseRules({ mode: "code", code: 'const REST = "http://118.175.0.247:1317";' });
    expect(r.state).toBe("answered");
    expect(r.state === "answered" && r.diagnosis.rule).toBe("MAINNET_PORT");
  });

  it("reads a failed transaction and diagnoses its log", async () => {
    const r = await diagnoseRules({ mode: "tx", tx: "0x" + HASH.toLowerCase() }, { tools: new ChainTools({ fetch: hub(failedTx) }) });
    expect(r).toMatchObject({ state: "answered", diagnosis: { rule: "GAS_PRICE" } });
  });

  it("reports a successful transaction and a missing one", async () => {
    const ok = await diagnoseRules({ tx: HASH }, { tools: new ChainTools({ fetch: hub({ ...failedTx, code: 0, raw_log: "" }) }) });
    expect(ok).toMatchObject({ state: "tx_ok" });
    expect(await diagnoseRules({ tx: HASH }, { tools: new ChainTools({ fetch: hub(null) }) })).toEqual({ state: "tx_not_found", input: HASH });
  });

  it("reads a transaction when a bare hash is pasted as the error", async () => {
    const tools = new ChainTools({ fetch: hub(failedTx) });
    expect(await diagnoseRules({ error: " 0x" + HASH.toLowerCase() + "\n" }, { tools })).toMatchObject({ state: "answered", diagnosis: { rule: "GAS_PRICE" } });
    expect(await diagnoseRules({ mode: "error", error: HASH }, { tools })).toMatchObject({ state: "answered" });
  });

  it("refuses empty input and bad hashes", async () => {
    expect(await diagnoseRules({ error: "  " })).toMatchObject({ state: "invalid" });
    expect(await diagnoseRules({ mode: "tx", tx: "123" })).toMatchObject({ state: "invalid" });
  });

  it("flattens for older clients", async () => {
    const r = await diagnoseRules({ error: "Stargate queries are disabled" });
    expect(flatten(r)).toMatchObject({ known: true, rule: "STARGATE_OFF" });
    expect(flatten({ state: "busy" })).toEqual({ known: false, cause: "unknown", fix: [], sources: [] });
  });
});

describe("doctorApi and askDoctor (DOC-07 client)", () => {
  const answered: DiagnoseResponse = {
    state: "answered",
    via: "api",
    input: "account sequence mismatch",
    facts: [],
    steps: [],
    findings: [],
    diagnosis: { known: true, cause: "Another transaction used that sequence", fix: ["Wait one block and resend"], sources: ["https://github.com/openmetaearth/me-hub/blob/main/x.go#L1"], evidence: [], also: [] },
  };

  it("posts the request and returns the API's answer", async () => {
    let body: unknown;
    const f = (async (url: string, init: RequestInit) => {
      expect(url).toBe("https://doctor.test/diagnose");
      body = JSON.parse(String(init.body));
      return Response.json(answered);
    }) as unknown as typeof fetch;
    expect(await doctorApi("https://doctor.test", f)({ error: "account sequence mismatch", source: "cli" })).toEqual(answered);
    expect(body).toEqual({ error: "account sequence mismatch", source: "cli" });
  });

  it("throws DoctorBusyError on 429", async () => {
    const f = (async () => new Response("", { status: 429 })) as unknown as typeof fetch;
    await expect(doctorApi("https://doctor.test", f)({ error: "x" })).rejects.toBeInstanceOf(DoctorBusyError);
  });

  it("asks the API only when no rule matches", async () => {
    let calls = 0;
    const api = async () => (calls++, answered);
    expect(await askDoctor({ error: "Stargate queries are disabled" }, { api })).toMatchObject({ via: "rules" });
    expect(calls).toBe(0);
    expect(await askDoctor({ error: "account sequence mismatch" }, { api })).toBe(answered);
    expect(calls).toBe(1);
  });

  it("keeps the rules answer when the API fails", async () => {
    const r = await askDoctor({ error: "account sequence mismatch" }, { api: async () => Promise.reject(new DoctorBusyError()) });
    expect(r).toMatchObject({ state: "unknown", steps: [{ label: "Rules checked" }, { label: "ME repositories searched", status: "failed", note: "busy, try again in a minute" }] });
  });
});
