import { describe, expect, it } from "vitest";
import { answer, casebookFix, evidenceFrom, joinFragments, fixMinFee, fixRestPort, groundedStep, offTopic, type DoctorDeps } from "../src/answer.ts";
import { GroqLimitError, groqChat, groqKeys, type Chat, type ChatMessage } from "../src/groq.ts";
import { Budget, FREE_TIER, fingerprint } from "../src/limits.ts";
import { Store } from "../src/store.ts";

const SEQ = "account sequence mismatch, expected 12, got 11: incorrect account sequence";

function store(): Store {
  const s = new Store();
  s.insert([
    { source: "ethermint (ME fork)", path: "app/ante/sigverify.go", url: "https://github.com/openmetaearth/ethermint/blob/main/app/ante/sigverify.go#L1-L40", text: "app/ante/sigverify.go\nif sig.Sequence != acc.GetSequence() { return errorsmod.Wrapf(ErrWrongSequence, \"account sequence mismatch, expected %d, got %d\") } // incorrect account sequence" },
    { source: "me-docs", path: "docs/tx.md", url: "https://github.com/openmetaearth/me-docs/blob/main/docs/tx.md#L1-L40", text: "docs/tx.md\nEach account sequence must match; on a mismatch wait for the pending transaction and query the account again. incorrect" },
  ]);
  return s;
}

function chatSaying(reply: unknown, seen: ChatMessage[][] = []): Chat {
  return async (m) => {
    seen.push(m);
    return { model: "openai/gpt-oss-120b", content: typeof reply === "string" ? reply : JSON.stringify(reply), tokens: 900 };
  };
}

const good = { known: true, cause: "Two transactions from one account used the same sequence.", fix: ["Wait for the pending transaction", "Query the account sequence and resend"], sources: ["S1", "S2"], evidence: "account sequence mismatch, expected %d, got %d" };

describe("Doctor answer (DOC-04)", () => {
  it("answers from rules without touching search or the AI", async () => {
    let called = 0;
    const r = await answer({ error: "Stargate queries are disabled" }, { store: store(), budget: new Budget(), chat: async () => (called++, Promise.reject(new Error())) });
    expect(r.body).toMatchObject({ state: "answered", via: "rules", known: true, rule: "STARGATE_OFF" });
    expect(called).toBe(0);
  });

  it("gives a cited AI answer when no rule matches", async () => {
    const seen: ChatMessage[][] = [];
    const deps: DoctorDeps = { store: store(), budget: new Budget(), chat: chatSaying(good, seen) };
    const r = await answer({ error: SEQ, source: "cli" }, deps);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      state: "answered",
      via: "api",
      known: true,
      cause: good.cause,
      diagnosis: { title: "From ME's code and docs", fix: good.fix, sources: ["https://github.com/openmetaearth/ethermint/blob/main/app/ante/sigverify.go#L1-L40", "https://github.com/openmetaearth/me-docs/blob/main/docs/tx.md#L1-L40"], evidence: [{ file: "app/ante/sigverify.go" }] },
    });
    const user = seen[0]![1]!.content;
    expect(user).toContain("[S1] ethermint (ME fork)");
    expect(user).toContain(`ERROR:\n${SEQ}`);
    expect(seen[0]![0]!.content).toContain("known=false");
    expect(seen[0]![0]!.content).toContain("Never invent one");
    expect(seen[0]![0]!.content).toContain("https://beta-hub-8545.explorer-testnet.me");
    expect(deps.budget.status()).toMatchObject({ requestsToday: 1, tokensToday: 900 });
  });

  it("declines database, Docker, React and Python errors without asking the model", async () => {
    let calls = 0;
    const deps: DoctorDeps = { store: store(), budget: new Budget(), chat: async (m) => (calls++, chatSaying(good)(m)) };
    const r = await answer({ error: 'error: duplicate key value violates unique constraint "users_email_key"' }, deps);
    expect(r.body).toMatchObject({ state: "unknown", via: "api" });
    expect(JSON.stringify(r.body)).toContain("database error, not an ME one");
    expect(calls).toBe(0);
    expect(offTopic("docker: Error response from daemon: Bind for 0.0.0.0:3000 failed: port is already allocated.")).toBe("Docker");
    expect(offTopic("Traceback (most recent call last):\nKeyError: 'x'")).toBe("Python");
    // the same kinds of text next to something on chain may still be about ME
    expect(offTopic("docker: Error response from daemon while starting med with --minimum-gas-prices 0.02umec")).toBeNull();
    expect(offTopic(SEQ)).toBeNull();
  });

  it("drops the model's own step numbers", async () => {
    const r = await answer({ error: SEQ }, { store: store(), budget: new Budget(), chat: chatSaying({ ...good, fix: ["1. Wait for the pending transaction", "2) Query the account sequence and resend"] }) });
    expect(r.body).toMatchObject({ state: "answered", diagnosis: { fix: good.fix } });
  });

  it("does not keep a smaller model's decline, so the best model can try again", async () => {
    let calls = 0;
    const small: Chat = async () => (calls++, { model: "openai/gpt-oss-20b", content: '{"known":false}', tokens: 500 });
    const deps: DoctorDeps = { store: store(), budget: new Budget(), chat: small };
    await answer({ error: SEQ }, deps);
    await answer({ error: SEQ }, deps);
    expect(calls).toBe(2);
    const best: Chat = async () => (calls++, { model: "openai/gpt-oss-120b", content: '{"known":false}', tokens: 500 });
    const again: DoctorDeps = { store: store(), budget: new Budget(), chat: best };
    await answer({ error: SEQ }, again);
    await answer({ error: SEQ }, again);
    expect(calls).toBe(3);
  });

  it("reuses the answer for the same error with other numbers", async () => {
    let calls = 0;
    const deps: DoctorDeps = { store: store(), budget: new Budget(), chat: async (m) => (calls++, chatSaying(good)(m)) };
    await answer({ error: SEQ }, deps);
    const again = await answer({ error: SEQ.replace("12", "99").replace("11", "98") }, deps);
    expect(calls).toBe(1);
    expect(again.body.state === "answered" && again.body.steps.at(-1)).toMatchObject({ label: "Answer reused" });
  });

  it("says not sure when the model cannot back an answer or cites nothing", async () => {
    for (const reply of [{ known: false, cause: "", fix: [], sources: [] }, { ...good, sources: [] }, { ...good, sources: ["S9"] }, "not json at all"]) {
      const r = await answer({ error: SEQ }, { store: store(), budget: new Budget(), chat: chatSaying(reply) });
      expect(r.body).toMatchObject({ state: "unknown", via: "api", known: false });
    }
  });

  it("says not sure without spending AI budget when the sources are thin", async () => {
    const deps: DoctorDeps = { store: store(), budget: new Budget(), chat: chatSaying(good) };
    const r = await answer({ error: "my wasm contract panicked in instantiate" }, deps);
    expect(r.body).toMatchObject({ state: "unknown", steps: [{}, { label: "ME repositories searched", note: expect.stringContaining("will not guess") }] });
    expect(deps.budget.status().requestsToday).toBe(0);
  });

  it("is busy when the free tier is used up or Groq limits us (DOC-05)", async () => {
    const full = new Budget({ ...FREE_TIER, perDay: 0 });
    expect(await answer({ error: SEQ }, { store: store(), budget: full, chat: chatSaying(good) })).toEqual({ status: 429, body: { state: "busy" } });
    const limited: Chat = async () => Promise.reject(new GroqLimitError("x"));
    expect(await answer({ error: SEQ }, { store: store(), budget: new Budget(), chat: limited })).toEqual({ status: 429, body: { state: "busy" } });
  });

  it("answers from search alone as unknown when no AI key is set", async () => {
    const r = await answer({ error: SEQ }, { store: store(), budget: new Budget() });
    expect(r.body).toMatchObject({ state: "unknown", steps: [{}, {}, { label: "AI answer", status: "skipped" }] });
  });
});

describe("grounding checks on fix steps", () => {
  it("keeps real commands and ME endpoints, drops invented ones", () => {
    expect(groundedStep("Run shipyard tx 766E... to read the result", "")).toBe(true);
    expect(groundedStep("Query it with med query account <address>", "")).toBe(true);
    expect(groundedStep("Send it to https://beta-hub-8545.explorer-testnet.me.", "")).toBe(true);
    expect(groundedStep('shipyard tx call <contract> "unpause()"', "")).toBe(false);
    expect(groundedStep("shipyard unpause <contract>", "")).toBe(false);
    expect(groundedStep("cast send --rpc-url https://rpc.mechain.testnet", "")).toBe(false);
    expect(groundedStep("see https://example.com/x", "docs at https://example.com/x")).toBe(true);
  });

  it("keeps med commands only when an indexed CLI defines them or a cited source shows them", () => {
    const known = (n: string) => n === "account";
    expect(groundedStep("med query auth account <address> --node https://beta-hub-26657.explorer-testnet.me", "", known)).toBe(true);
    expect(groundedStep("med tx evm call <contract> <calldata> --from admin", "", known)).toBe(false);
    expect(groundedStep("med query wstaking fixed-deposit-cfg-by-term me_earth 1", "run med query wstaking fixed-deposit-cfg-by-term", known)).toBe(true);
    expect(groundedStep("med tx evm call x", "")).toBe(false);
  });

  it("keeps the evidence line only when a cited source really contains it", () => {
    const cited = [{ path: "x/auth/ante/sigverify.go", text: "return errorsmod.Wrapf(\n  sdkerrors.ErrWrongSequence,   \"account sequence mismatch, expected %d, got %d\")" }];
    expect(evidenceFrom('sdkerrors.ErrWrongSequence, "account sequence mismatch, expected %d, got %d"', cited)).toEqual([{ text: 'sdkerrors.ErrWrongSequence, "account sequence mismatch, expected %d, got %d"', file: "x/auth/ante/sigverify.go" }]);
    expect(evidenceFrom("the chain checks your nonce carefully", cited)).toEqual([]);
    expect(evidenceFrom(42, cited)).toEqual([]);
  });

  it("removes unbacked steps and says so, and gives up when none are left", async () => {
    const mixed = { ...good, fix: ['shipyard tx call c "unpause()"', "Wait for the pending transaction"] };
    const r = await answer({ error: SEQ }, { store: store(), budget: new Budget(), chat: chatSaying(mixed) });
    expect(r.body).toMatchObject({ state: "answered", diagnosis: { fix: ["Wait for the pending transaction"] } });
    expect(r.body.state === "answered" && r.body.steps.at(-1)!.note).toContain("1 unbacked step removed");
    const none = await answer({ error: SEQ }, { store: store(), budget: new Budget(), chat: chatSaying({ ...good, fix: ["shipyard fixit"] }) });
    expect(none.body).toMatchObject({ state: "unknown" });
  });
});

describe("free-tier budget", () => {
  it("allows 30 a minute, 1,000 a day and 200,000 tokens a day, reset at midnight UTC", () => {
    let now = Date.UTC(2026, 11, 11, 12, 0, 0);
    const b = new Budget(FREE_TIER, () => now);
    for (let i = 0; i < 30; i++) expect(b.take()).toBe(true);
    expect(b.take()).toBe(false);
    now += 61_000;
    expect(b.take()).toBe(true);
    b.spend(200_000);
    now += 1_000;
    expect(b.take()).toBe(false);
    now = Date.UTC(2026, 11, 12, 0, 5, 0);
    expect(b.take()).toBe(true);
    expect(b.status()).toMatchObject({ requestsToday: 1, tokensToday: 0 });
  });

  it("limits each IP to 10 a minute", () => {
    const b = new Budget();
    for (let i = 0; i < 10; i++) expect(b.allowIp("1.2.3.4")).toBe(true);
    expect(b.allowIp("1.2.3.4")).toBe(false);
    expect(b.allowIp("5.6.7.8")).toBe(true);
  });

  it("fingerprints errors without their hashes, addresses and numbers", () => {
    const a = fingerprint("error", "tx 0xABCDEF failed at height 12 for me1wzvhjux9rqfdcwspp37srdgwp5tac7wgc9jya3");
    const b = fingerprint("error", "TX 0x1234 failed at height 99 for me1hts45hdwxtp49f6zkvx6aeq7627794y9z4hv4s");
    expect(a).toBe(b);
    expect(fingerprint("code", "x")).not.toBe(fingerprint("error", "x"));
  });
});

describe("groqChat", () => {
  type Reply = (model: string, json: boolean, key: string) => Response;
  function groq(available: string[] | null, reply: Reply) {
    const calls: string[] = [];
    const keyed: string[] = [];
    const f = (async (url: string, init?: RequestInit) => {
      if (url.endsWith("/models")) return available ? Response.json({ data: available.map((id) => ({ id })) }) : new Response("", { status: 500 });
      const body = JSON.parse(String(init!.body)) as { model: string; response_format?: unknown };
      const key = ((init!.headers as Record<string, string>).authorization ?? "").replace("Bearer ", "");
      calls.push(`${body.model}${body.response_format ? "" : " (no json)"}`);
      keyed.push(`${key}:${body.model}`);
      return reply(body.model, Boolean(body.response_format), key);
    }) as unknown as typeof fetch;
    return { f, calls, keyed };
  }
  const ok = (content = '{"known":false}') => Response.json({ choices: [{ message: { content } }], usage: { total_tokens: 321 } });

  it("waits out a short rate limit on the best model instead of falling back", async () => {
    let n = 0;
    const waits: number[] = [];
    const { f, calls } = groq(["openai/gpt-oss-120b", "openai/gpt-oss-20b"], () => (n++ === 0 ? new Response("", { status: 429, headers: { "retry-after": "7" } }) : ok()));
    const r = await groqChat("k", f, undefined, async (ms) => void waits.push(ms))([]);
    expect(r.model).toBe("openai/gpt-oss-120b");
    expect(waits).toEqual([7_000]);
    expect(calls).toEqual(["openai/gpt-oss-120b", "openai/gpt-oss-120b"]);
    const long = groq(["openai/gpt-oss-120b", "openai/gpt-oss-20b"], (m) => (m === "openai/gpt-oss-120b" ? new Response("", { status: 429, headers: { "retry-after": "50" } }) : ok()));
    expect((await groqChat("k", long.f, undefined, async () => undefined)([])).model).toBe("openai/gpt-oss-20b");
  });

  it("falls back to the next model the key can use, and reports tokens", async () => {
    const { f, calls } = groq(["openai/gpt-oss-120b", "openai/gpt-oss-20b"], (m) => (m === "openai/gpt-oss-120b" ? new Response("{}", { status: 503 }) : ok()));
    expect(await groqChat("k", f)([{ role: "user", content: "x" }])).toEqual({ model: "openai/gpt-oss-20b", content: '{"known":false}', tokens: 321 });
    expect(calls).toEqual(["openai/gpt-oss-120b", "openai/gpt-oss-20b"]);
  });

  it("asks again without JSON mode when Groq rejects the reply's JSON", async () => {
    const { f, calls } = groq(null, (_m, json) => (json ? Response.json({ error: { code: "json_validate_failed" } }, { status: 400 }) : ok("```json\n{}\n```")));
    expect((await groqChat("k", f)([])).content).toContain("{}");
    expect(calls).toEqual(["openai/gpt-oss-120b", "openai/gpt-oss-120b (no json)"]);
  });

  it("reports every model's error, and GroqLimitError when all are rate limited", async () => {
    const down = groq(["openai/gpt-oss-120b", "llama-3.1-8b-instant"], (m) => Response.json({ error: { message: `${m} broke` } }, { status: 500 }));
    await expect(groqChat("k", down.f)([])).rejects.toThrow(/gpt-oss-120b 500.*\| llama-3.1-8b-instant 500/);
    const limited = groq(null, () => new Response("", { status: 429 }));
    await expect(groqChat("k", limited.f)([])).rejects.toBeInstanceOf(GroqLimitError);
  });

  it("reads GROQ_API_KEY and GROQ_API_KEY_1 to _9, in order and without repeats", () => {
    expect(groqKeys({ GROQ_API_KEY_2: "b", GROQ_API_KEY: "a", GROQ_API_KEY_1: " c ", GROQ_API_KEY_3: "a", GROQ_API_KEY_4: "" })).toEqual(["a", "c", "b"]);
    expect(groqKeys({})).toEqual([]);
  });

  it("hands over to the next key on the best model before falling back to a smaller model", async () => {
    const tpd = () => new Response("", { status: 429, headers: { "retry-after": "3600" } });
    const { f, keyed } = groq(["openai/gpt-oss-120b", "openai/gpt-oss-20b"], (m, _j, key) => (key === "a" ? tpd() : ok()));
    let t = 0;
    const chat = groqChat(["a", "b"], f, undefined, async () => undefined, () => t);
    expect((await chat([])).model).toBe("openai/gpt-oss-120b");
    expect(keyed).toEqual(["a:openai/gpt-oss-120b", "b:openai/gpt-oss-120b"]);
    // the spent key rests until its retry-after passes
    await chat([]);
    expect(keyed.slice(2)).toEqual(["b:openai/gpt-oss-120b"]);
    t = 3_601_000;
    await chat([]);
    expect(keyed.slice(3)).toEqual(["a:openai/gpt-oss-120b", "b:openai/gpt-oss-120b"]);
  });

  it("is busy only when every key is limited on every model", async () => {
    const { f, keyed } = groq(["openai/gpt-oss-120b", "openai/gpt-oss-20b"], () => new Response("", { status: 429, headers: { "retry-after": "600" } }));
    const chat = groqChat(["a", "b"], f, undefined, async () => undefined, () => 0);
    await expect(chat([])).rejects.toBeInstanceOf(GroqLimitError);
    expect(keyed).toEqual(["a:openai/gpt-oss-120b", "b:openai/gpt-oss-120b", "a:openai/gpt-oss-20b", "b:openai/gpt-oss-20b"]);
    // while they rest, no call is spent
    await expect(chat([])).rejects.toBeInstanceOf(GroqLimitError);
    expect(keyed).toHaveLength(4);
  });
});

describe("fixRestPort", () => {
  it("moves REST paths from the RPC port to 1317 and leaves --node alone", () => {
    expect(fixRestPort("curl https://beta-hub-26657.explorer-testnet.me/metaearth/wstaking/fixed_deposit_cfg")).toBe(
      "curl https://beta-hub-1317.explorer-testnet.me/metaearth/wstaking/fixed_deposit_cfg",
    );
    expect(fixRestPort("GET https://beta-hub-26657.explorer-testnet.me/cosmos/auth/v1beta1/accounts/me1x")).toContain("beta-hub-1317");
    const node = "med query auth account me1x --node https://beta-hub-26657.explorer-testnet.me";
    expect(fixRestPort(node)).toBe(node);
  });
});

describe("fixMinFee", () => {
  it("raises fees below ME's 10000umec minimum and keeps larger ones", () => {
    expect(fixMinFee("med tx staking deposit-fixed 1000000umec 1 --fees 2000umec")).toBe("med tx staking deposit-fixed 1000000umec 1 --fees 10000umec");
    expect(fixMinFee("--fees=500umec")).toBe("--fees 10000umec");
    expect(fixMinFee("--fees 20000umec")).toBe("--fees 20000umec");
  });
});

describe("casebookFix", () => {
  it("reads every casebook entry's Fix bullets, joining wrapped lines", async () => {
    const { readFileSync } = await import("node:fs");
    const book = readFileSync(new URL("../../../docs/doctor-casebook.md", import.meta.url), "utf8");
    const entries = book.split(/^## /m).slice(1);
    for (const e of entries) expect(casebookFix(e).length, e.split("\n")[0]).toBeGreaterThan(0);
    const staking = entries.find((e) => e.startsWith("fixed deposit config status inactive"))!;
    const fix = casebookFix(staking);
    expect(fix.some((f) => f.includes("--fees 10000umec") && f.includes("deposit-fixed"))).toBe(true);
    expect(fix.every((f) => !f.includes("\n"))).toBe(true);
  });

  it("returns nothing without a Fix list", () => {
    expect(casebookFix("Cause: something.")).toEqual([]);
  });
});

describe("joinFragments", () => {
  it("rejoins a step split by unescaped quotes", () => {
    const live = [
      "Call the contract's `paused()` view function to confirm it returns true.",
      "If you control the contract (owner or an account with the PAUSER role)",
      "send an",
      "unpause()",
      "transaction from that account (e.g.",
      "await contract.unpause()",
      "Wait for the owner otherwise.",
    ];
    expect(joinFragments(live)).toEqual([
      live[0],
      "If you control the contract (owner or an account with the PAUSER role) send an unpause() transaction from that account (e.g. await contract.unpause()",
      live[6],
    ]);
  });

  it("leaves whole steps alone, with or without a full stop", () => {
    const steps = ["Query the account sequence", "Re-sign with that sequence.", "Use `--fees 10000umec`", "Send it again"];
    expect(joinFragments(steps)).toEqual(steps);
  });
});

describe("groundedStep shipyard flags", () => {
  it("drops a shipyard command with a flag the CLI does not have", () => {
    expect(groundedStep("Regenerate the schema with `cargo schema` or `shipyard compile --schema`.", "")).toBe(false);
    expect(groundedStep("Run `shipyard attest 0xabc --min-level 2 --relay` again.", "")).toBe(true);
    expect(groundedStep("Regenerate or view the contract schema (cargo schema or shipyard compile).", "")).toBe(false);
    expect(groundedStep("Rebuild with `shipyard compile`, then deploy.", "")).toBe(true);
    expect(groundedStep("Run `shipyard doctor --tx 0xabc` and then `med tx wasm execute x y --gas auto`.", "", () => true)).toBe(true);
  });
});
