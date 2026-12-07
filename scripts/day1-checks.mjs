#!/usr/bin/env node
// Shipyard day-1 checks (PRD: "Day-1 checks and decisions").
// Run on your own machine:  node scripts/day1-checks.mjs [me1address-with-ME-ID] [me1address-with-deposit]
// Needs Node 18+. No dependencies. Prints a report you can paste into evidence/.
//
// Override endpoints with env vars: HUB_REST, EVM_RPC, MAINNET_REST.

const HUB_REST = process.env.HUB_REST ?? "https://beta-hub-1317.explorer-testnet.me";
const EVM_RPC = process.env.EVM_RPC ?? "https://beta-hub-8545.explorer-testnet.me";
const MAINNET_REST = process.env.MAINNET_REST ?? "http://118.175.0.247:11317";
const [meIdAddr, depositAddr] = process.argv.slice(2);

const results = [];
const log = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok === true ? "PASS" : ok === false ? "FAIL" : "INFO"}  ${name}\n      ${detail}`);
};

async function get(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  const text = await r.text();
  let json;
  try { json = JSON.parse(text); } catch { json = undefined; }
  return { status: r.status, json, text };
}

async function rpc(url, method, params) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(15000),
  });
  return r.json();
}

async function step(name, fn) {
  try { await fn(); } catch (e) { log(name, false, String(e?.cause?.code ?? e?.message ?? e)); }
}

await step("Testnet Hub REST reachable, chain id", async () => {
  const { json } = await get(`${HUB_REST}/cosmos/base/tendermint/v1beta1/node_info`);
  const net = json?.default_node_info?.network;
  log("Testnet Hub REST reachable, chain id", net === "mechain_400-1", `network=${net} app=${json?.application_version?.version}`);
});

await step("ME ID lookup (REST)", async () => {
  if (!meIdAddr) return log("ME ID lookup (REST)", null, "skipped: pass an me1 address that has an ME ID as the first argument");
  const { status, json, text } = await get(`${HUB_REST}/metaearth/did/did?address=${meIdAddr}`);
  log("ME ID lookup (REST)", status === 200 && !!json?.info?.did, `HTTP ${status} ${text.slice(0, 400)}`);
});

await step("ME ID not-found shape", async () => {
  // Valid bech32 for 32 zero bytes: decodes, but has no ME ID.
  const nobody = "me1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqsdk92";
  const { status, text } = await get(`${HUB_REST}/metaearth/did/did?address=${nobody}`);
  log("ME ID not-found shape", /did code 111/.test(text) ? true : null, `HTTP ${status} ${text.slice(0, 300)}  (expect code 111 / DID not found)`);
});

await step("Fixed deposits by account (REST, off-chain only)", async () => {
  if (!depositAddr) return log("Fixed deposits by account (REST, off-chain only)", null, "skipped: pass an me1 address with a fixed deposit as the second argument");
  const { status, text } = await get(`${HUB_REST}/metaearth/wstaking/fixed_deposit_by_acct/${depositAddr}/ALL_STATE`);
  log("Fixed deposits by account (REST, off-chain only)", status === 200, `HTTP ${status} ${text.slice(0, 600)}`);
});

await step("Regions (REST)", async () => {
  const { status, json, text } = await get(`${HUB_REST}/metaearth/wstaking/all-region`);
  const first = json?.region?.[0];
  log("Regions (REST)", status === 200, first ? `first region: ${JSON.stringify(first).slice(0, 400)}` : `HTTP ${status} ${text.slice(0, 300)}`);
});

await step("EVM RPC reachable, chain id", async () => {
  const r = await rpc(EVM_RPC, "eth_chainId", []);
  const id = r?.result ? parseInt(r.result, 16) : undefined;
  log("EVM RPC reachable, chain id", id === 400, `${EVM_RPC} -> chainId=${id} ${r?.error ? JSON.stringify(r.error) : ""}`);
});

await step("EVM supports PUSH0 (Shanghai)", async () => {
  // Creation code: PUSH0 PUSH0 RETURN. Succeeds only if the EVM knows PUSH0.
  const r = await rpc(EVM_RPC, "eth_call", [{ data: "0x5f5ff3" }, "latest"]);
  const ok = r?.result !== undefined && !r?.error;
  log("EVM supports PUSH0 (Shanghai)", ok, ok ? "PUSH0 works: Solidity can target Shanghai or later" : `PUSH0 rejected: compile Solidity for Paris. ${JSON.stringify(r?.error ?? r)}`);
});

await step("Mainnet ME ID lookups on port 11317", async () => {
  const { status, json, text } = await get(`${MAINNET_REST}/cosmos/base/tendermint/v1beta1/node_info`);
  const net = json?.default_node_info?.network;
  let detail = `network=${net} HTTP ${status}`;
  if (meIdAddr) {
    const d = await get(`${MAINNET_REST}/metaearth/did/did?address=${meIdAddr}`);
    detail += ` | did lookup HTTP ${d.status} ${d.text.slice(0, 200)}`;
  }
  log("Mainnet ME ID lookups on port 11317", net === "me-chain" ? true : null, detail || text.slice(0, 200));
});

const failed = results.filter((r) => r.ok === false).length;
console.log(`\n${results.length} checks, ${failed} failed. Save this output to evidence/day1-checks.txt`);
process.exitCode = failed ? 1 : 0;
