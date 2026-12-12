import { describe, expect, it } from "vitest";
import { gzipSync } from "node:zlib";
import { Readable } from "node:stream";
import { readTar, gunzip } from "../src/tar.ts";
import { chunkFile, chunkMarkdown, ingestSource, OVERLAP, WINDOW } from "../src/ingest.ts";
import { keepFile } from "../src/sources.ts";
import { Store } from "../src/store.ts";
import { ftsQuery, retrieve, terms } from "../src/search.ts";

/** A minimal ustar writer, with a pax header for long paths like GitHub's. */
function tar(files: Record<string, string>): Buffer {
  const blocks: Buffer[] = [];
  const header = (name: string, size: number, type: string) => {
    const h = Buffer.alloc(512);
    h.write(name.slice(0, 100), 0);
    h.write("0000644\0", 100);
    h.write(size.toString(8).padStart(11, "0") + "\0", 124);
    h.write(type, 156);
    h.write("ustar\0", 257);
    h.write("        ", 148);
    let sum = 0;
    for (const b of h) sum += b;
    h.write(sum.toString(8).padStart(6, "0") + "\0 ", 148);
    return h;
  };
  const pad = (b: Buffer) => Buffer.concat([b, Buffer.alloc((512 - (b.length % 512)) % 512)]);
  for (const [name, text] of Object.entries(files)) {
    const body = Buffer.from(text);
    if (name.length > 100) {
      const rec = `path=${name}\n`;
      let len = rec.length + 3;
      len = rec.length + String(len).length + 1;
      const pax = Buffer.from(`${len} ${rec}`);
      blocks.push(header("pax", pax.length, "x"), pad(pax));
    }
    blocks.push(header(name, body.length, "0"), pad(body));
  }
  blocks.push(Buffer.alloc(1024));
  return Buffer.concat(blocks);
}

const long = "me-hub-main/" + "x/".repeat(60) + "keeper.go";

describe("tar reader", () => {
  it("reads regular files and pax long paths from a gzipped stream", async () => {
    const gz = gzipSync(tar({ "me-hub-main/README.md": "hello", [long]: "package keeper" }));
    const body = Readable.toWeb(Readable.from([gz.subarray(0, 100), gz.subarray(100)])) as ReadableStream<Uint8Array>;
    const out = [];
    for await (const e of readTar(gunzip(body))) out.push([e.path, e.body.toString()]);
    expect(out).toEqual([
      ["me-hub-main/README.md", "hello"],
      [long, "package keeper"],
    ]);
  });

  it("skips bodies the caller does not want", async () => {
    const out = [];
    for await (const e of readTar(Readable.from([tar({ "a.png": "xx", "b.go": "package b" })]), (p) => p.endsWith(".go"))) out.push(e.path);
    expect(out).toEqual(["b.go"]);
  });
});

describe("index build (DOC-02)", () => {
  it("keeps source and docs, drops generated and vendored files", () => {
    expect(keepFile("x/did/keeper/grpc_query.go", 100)).toBe(true);
    expect(keepFile("docs/intro.md", 100)).toBe(true);
    expect(keepFile("x/did/types/query.pb.go", 100)).toBe(false);
    expect(keepFile("ts-client/metaearth.did/types.ts", 100)).toBe(false);
    expect(keepFile("node_modules/a/index.js", 100)).toBe(false);
    expect(keepFile("logo.png", 100)).toBe(false);
    expect(keepFile("big.go", 500_000)).toBe(false);
  });

  it("splits files into overlapping windows that link to their lines", () => {
    const text = Array.from({ length: 70 }, (_, i) => `line ${i + 1} with enough text in it`).join("\n");
    const chunks = chunkFile(text, (a, b) => `u#L${a}-L${b}`, "me-hub", "a.go");
    expect(chunks.map((c) => c.url)).toEqual([`u#L1-L${WINDOW}`, `u#L${WINDOW - OVERLAP + 1}-L70`]);
    expect(chunks[0]!.text.startsWith("a.go\nline 1")).toBe(true);
    expect(chunkFile("x".repeat(3_000), () => "", "s", "min.js")).toEqual([]);
  });

  it("ingests a GitHub tarball into the store with blob links", async () => {
    const gz = gzipSync(tar({ "me-hub-main/x/did/keeper/grpc_query.go": 'return nil, status.Error(codes.NotFound, "did document not exist")\n'.repeat(3), "me-hub-main/x/did/types/query.pb.go": "generated" }));
    const f = (async (url: string) => {
      expect(url).toBe("https://codeload.github.com/openmetaearth/me-hub/tar.gz/refs/heads/main");
      return new Response(gz);
    }) as unknown as typeof fetch;
    const store = new Store();
    expect(await ingestSource({ kind: "repo", repo: "openmetaearth/me-hub", branch: "main", label: "me-hub" }, store, { root: ".", fetch: f })).toEqual({ files: 1, chunks: 1 });
    expect(store.search('"document"')[0]).toMatchObject({ source: "me-hub", path: "x/did/keeper/grpc_query.go", url: "https://github.com/openmetaearth/me-hub/blob/main/x/did/keeper/grpc_query.go#L1-L4" });
  });
});

describe("upstream sources and the casebook", () => {
  it("reads a tag tarball and keeps only the files a source includes", async () => {
    const gz = gzipSync(tar({ "wasmd-0.43.0/x/wasm/types/errors.go": 'ErrExecuteFailed = errorsmod.Register(DefaultCodespace, 5, "execute wasm contract failed")\n'.repeat(2), "wasmd-0.43.0/x/wasm/keeper/genesis.go": "package keeper // not wanted here at all" }));
    const f = (async (url: string) => {
      expect(url).toBe("https://codeload.github.com/CosmWasm/wasmd/tar.gz/refs/tags/v0.43.0");
      return new Response(gz);
    }) as unknown as typeof fetch;
    const store = new Store();
    const src = { kind: "repo" as const, repo: "CosmWasm/wasmd", branch: "v0.43.0", tag: true, include: /^x\/wasm\/types\/errors\.go$/, label: "wasmd 0.43" };
    expect(await ingestSource(src, store, { root: ".", fetch: f })).toEqual({ files: 1, chunks: 1 });
    expect(store.search('"execute"')[0]!.url).toBe("https://github.com/CosmWasm/wasmd/blob/v0.43.0/x/wasm/types/errors.go#L1-L3");
  });

  it("splits markdown at its ## headings so each entry is one passage", () => {
    const md = "# Casebook\nintro text that is long enough to keep around here\n\n## nonce too low\nCause: the nonce was already used by this account.\n\n## Pausable: paused\nCause: the contract is paused by its owner right now.\n";
    const chunks = chunkMarkdown(md, (a, b) => `c#L${a}-L${b}`, "Shipyard casebook", "docs/doctor-casebook.md");
    expect(chunks.map((c) => c.url)).toEqual(["c#L1-L3", "c#L4-L6", "c#L7-L9"]);
    expect(chunks[2]!.text).toContain("## Pausable: paused\nCause: the contract is paused");
  });

  it("knows which CLI commands an indexed cobra source defines", () => {
    const store = new Store();
    store.insert([
      { source: "Cosmos SDK", path: "x/auth/client/cli/query.go", url: "u", text: 'cmd := &cobra.Command{\n Use: "account [address]",\n Short: "Query for account by address"' },
      { source: "me-hub", path: "x/wstaking/client/cli/query_fixed_deposit_cfg.go", url: "u2", text: 'Use: "fixed-deposit-cfg-by-term [region-id] [term]",' },
      { source: "notes", path: "docs/call.md", url: "u3", text: 'Use: "call" is not a cobra file' },
    ]);
    expect(store.hasCliCommand("account")).toBe(true);
    expect(store.hasCliCommand("fixed-deposit-cfg-by-term")).toBe(true);
    expect(store.hasCliCommand("call")).toBe(false);
    expect(store.hasCliCommand("bad name")).toBe(false);
  });
});

describe("search", () => {
  it("pulls terms from an error and drops noise, hashes and numbers", () => {
    expect(terms("rpc error: code = Unknown desc = account sequence mismatch, expected 12, got 11 0xABCDEF0123456789ABCDEF")).toEqual(["account", "sequence", "mismatch"]);
    expect(terms("ErrDidNotFound did_not_found")).toEqual(["ErrDidNotFound", "Err", "Did", "Found", "did_not_found"]);
    expect(ftsQuery(["a\"b", "c"])).toBe('"ab" OR "c"');
    expect(terms('execution reverted (unknown custom error) (data="0xd93c0665")')).toEqual(["0xd93c0665", "execution", "reverted", "custom"]);
  });

  it("only calls hits strong when they share enough of the error", () => {
    const store = new Store();
    store.insert([
      { source: "me-hub", path: "x/auth/ante.go", url: "u1", text: "account sequence mismatch: incorrect account sequence, expected and got" },
      { source: "me-hub", path: "x/auth/sig.go", url: "u2", text: "check the account sequence before signing; mismatch means incorrect nonce" },
      { source: "me-docs", path: "intro.md", url: "u3", text: "welcome to the account page" },
    ]);
    const r = retrieve(store, "account sequence mismatch, expected 12, got 11: incorrect account sequence");
    expect(r.strong).toBe(true);
    expect(r.hits.map((h) => h.url)).toEqual(["u1", "u2"]);
    expect(retrieve(store, "unrelated wasm panic in my contract").strong).toBe(false);
  });

  it("puts the matching casebook entry first even when bigger files share more words", () => {
    const store = new Store();
    const noise = "parsing variant balance token_info minter allowance cw20_base QueryMsg expected";
    store.insert([
      { source: "me-docs", path: "a.md", url: "u1", text: `${noise} one` },
      { source: "me-docs", path: "b.md", url: "u2", text: `${noise} two` },
      { source: "Shipyard casebook", path: "docs/doctor-casebook.md", url: "c", text: "## Error parsing into type ...: unknown variant\nUse snake_case names." },
    ]);
    const r = retrieve(store, "Error parsing into type cw20_base::msg::QueryMsg: unknown variant `Balance`, expected one of `balance`, `token_info`, `minter`, `allowance`");
    expect(r.hits[0]!.url).toBe("c");
  });
});
