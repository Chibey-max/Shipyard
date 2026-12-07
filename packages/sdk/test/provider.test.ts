import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { USER_AGENT, evmProvider } from "../src/index.ts";

describe("evmProvider", () => {
  let server: http.Server;
  let url = "";
  const seen: (string | undefined)[] = [];

  beforeAll(async () => {
    // Mimics ME's gateway: 403 without a User-Agent.
    server = http.createServer((req, res) => {
      seen.push(req.headers["user-agent"]);
      if (!req.headers["user-agent"]) return void res.writeHead(403).end("Forbidden");
      res.setHeader("content-type", "application/json");
      res.end('{"jsonrpc":"2.0","id":1,"result":"0x190"}');
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => server.close());

  it("sends the Shipyard User-Agent", async () => {
    const p = evmProvider(url, 400, { staticNetwork: true });
    expect(await p.send("eth_chainId", [])).toBe("0x190");
    expect(seen.at(-1)).toBe(USER_AGENT);
    p.destroy();
  });
});
