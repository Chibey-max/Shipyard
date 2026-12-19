#!/usr/bin/env node
// Calls Shipyard's deployed contracts on ME testnet and checks their answers.
// Used by the nightly testnet workflow. Read-only: no keys, no transactions.
//
//   node scripts/testnet-contracts.mjs [me1-with-ME-ID]
//
// Addresses default to the deploys recorded in evidence/testnet-deploys.md.

const REST = process.env.SHIPYARD_REST ?? "https://beta-hub-1317.explorer-testnet.me";
const EVM = process.env.SHIPYARD_EVM_RPC ?? "https://beta-hub-8545.explorer-testnet.me";
const UA = { "user-agent": "shipyard-nightly/0.1.0" };

const VERIFIED = process.argv[2] ?? process.env.SHIPYARD_TEST_ADDRESS ?? "me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl";
// A valid address that has never had an ME ID.
const EMPTY = "me1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqsdk92";

const C = {
  example: process.env.SHIPYARD_EXAMPLE ?? "me1hf9sthktjpdd84fruely0pdqlv8gcxhpx2rm5rhmt42gt64v8g7swxgrg5",
  membership: process.env.SHIPYARD_MEMBERSHIP ?? "me13c0qymncwge9y7d6jz8eyp5fj9cxm83yezycavf5k4g5t2pywwksmy3p9n",
  escrow: process.env.SHIPYARD_ESCROW ?? "me19lnz6jqczuwcersayv0mplgk47qzfaql0832d4la2hny4l4su9tsu46pt3",
  circle: process.env.SHIPYARD_CIRCLE ?? "me1sl04jnufm7c8gzk7u3asdh2m9xphrk5y7h9kazdklz6u3lf3twlsj2puaa",
  registry: process.env.SHIPYARD_REGISTRY ?? "0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F",
  poll: process.env.SHIPYARD_POLL ?? "0x760bBD83154c07A03666e77F59D7BF670271fDc9",
  solMembership: process.env.SHIPYARD_SOL_MEMBERSHIP ?? "0xD0607842676e753c7458f7141aaf16B0F95f119B",
};

async function get(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30_000) });
      const body = await r.json();
      return { status: r.status, body };
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise((ok) => setTimeout(ok, 2000 * i));
    }
  }
}

async function smart(contract, msg) {
  const b64 = Buffer.from(JSON.stringify(msg)).toString("base64");
  const { status, body } = await get(`${REST}/cosmwasm/wasm/v1/contract/${contract}/smart/${b64}`);
  if (status !== 200) throw new Error(`HTTP ${status}: ${body.message ?? JSON.stringify(body)}`);
  return body.data;
}

async function ethCall(to, data) {
  const r = await fetch(EVM, {
    method: "POST",
    headers: { ...UA, "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to, data }, "latest"] }),
    signal: AbortSignal.timeout(30_000),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message);
  return BigInt(j.result);
}

const checks = [
  ["Rust kit reads a real ME ID", async () => {
    const r = await smart(C.example, { me_id: { address: VERIFIED } });
    return r.did !== "" && r.status === "active" ? `did ${r.did}, level ${r.kyc_level}` : fail(r);
  }],
  ["require_me_id passes an active ME ID", async () => {
    const r = await smart(C.example, { require_me_id: { address: VERIFIED, min_level: "one" } });
    return r.ok ? "ok" : fail(r);
  }],
  ["require_me_id refuses an address with no ME ID", async () => {
    const r = await smart(C.example, { require_me_id: { address: EMPTY, min_level: "one" } });
    return !r.ok && r.reason.includes("has no ME ID") ? r.reason : fail(r);
  }],
  ["require_me_id refuses a level too low", async () => {
    const r = await smart(C.example, { require_me_id: { address: VERIFIED, min_level: "five" } });
    return !r.ok && r.reason.includes("level too low") ? r.reason : fail(r);
  }],
  ["region query", async () => {
    const r = await smart(C.example, { region: { region_id: "chn" } });
    return r.region_id === "chn" ? r.name : fail(r);
  }],
  ["membership template answers", async () => {
    const r = await smart(C.membership, { config: {} });
    return `min level ${r.min_level}, ${r.member_count} members`;
  }],
  ["escrow template answers", async () => JSON.stringify(await smart(C.escrow, { config: {} }))],
  ["savings circle template answers", async () => JSON.stringify(await smart(C.circle, { config: {} }))],
  ["registry threshold is 2", async () => {
    const t = await ethCall(C.registry, "0x42cde4e8"); // threshold()
    return t === 2n ? "2 of 3" : fail(t);
  }],
  ["Solidity membership uses the registry", async () => {
    const r = await ethCall(C.solMembership, "0xed99bf81"); // meIdRegistry()
    return r === BigInt(C.registry) ? "registry set" : fail(r);
  }],
  ["poll refuses an unverified voter", async () => {
    // vote(0) from an address the registry has not verified must revert with NotVerified (0x1415d0a1).
    const r = await fetch(EVM, {
      method: "POST",
      headers: { ...UA, "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0", id: 1, method: "eth_call",
        params: [{ from: "0x000000000000000000000000000000000000dEaD", to: C.poll, data: "0x0121b93f" + "0".repeat(64) }, "latest"],
      }),
      signal: AbortSignal.timeout(30_000),
    }).then((x) => x.json());
    const data = r.error?.data ?? "";
    return String(data).startsWith("0x1415d0a1") ? "NotVerified" : fail(r);
  }],
];

function fail(got) {
  throw new Error(`unexpected answer: ${typeof got === "bigint" ? got : JSON.stringify(got)}`);
}

let failed = 0;
for (const [name, run] of checks) {
  try {
    console.log(`PASS  ${name}: ${await run()}`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name}: ${e.message}`);
  }
}
console.log(`\n${checks.length - failed} of ${checks.length} passed`);
process.exit(failed ? 1 : 0);
