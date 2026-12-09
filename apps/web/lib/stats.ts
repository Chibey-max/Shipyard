import { CONTRACTS, evmRpc, hubRest } from "./chain";

/** keccak256("Attested(address,bytes32,uint8,uint64,uint256)") */
const ATTESTED = "0x033813428a8e7beec4e30dd62cc6372df1bef7692e29622a0da79eebc802d29d";
/** the testnet EVM node refuses eth_getLogs over more than 10,000 blocks */
const SPAN = 10_000;
const hex = (n: number) => `0x${n.toString(16)}`;

export type Stats = {
  updatedAt: string;
  /** every ME ID on testnet, from x/did */
  meIds: number | null;
  /** Attested events on MeIdRegistry */
  proofs: number | null;
  /** not counted yet: each switches on with its service */
  projects: null;
  doctorFixes: null;
  groups: null;
  errors: Partial<Record<"meIds" | "proofs", string>>;
};

// Proofs are counted from the registry's events. The scan keeps its place between requests, so
// a warm server reads only the blocks since the last answer.
let scan = { to: CONTRACTS.registryFromBlock - 1, count: 0 };
let inflight: Promise<number> | null = null;

async function countProofs(): Promise<number> {
  const head = Number(await evmRpc<string>("eth_blockNumber", []));
  // stay two blocks behind the head so a block is never counted half indexed
  const last = head - 2;
  const ranges: [number, number][] = [];
  for (let a = scan.to + 1; a <= last; a += SPAN) ranges.push([a, Math.min(a + SPAN - 1, last)]);
  let found = 0;
  for (let i = 0; i < ranges.length; i += 4) {
    const logs = await Promise.all(
      ranges.slice(i, i + 4).map(([a, b]) => evmRpc<unknown[]>("eth_getLogs", [{ address: CONTRACTS.registry, topics: [ATTESTED], fromBlock: hex(a), toBlock: hex(b) }])),
    );
    found += logs.reduce((n, l) => n + l.length, 0);
  }
  scan = { to: Math.max(scan.to, last), count: scan.count + found };
  return scan.count;
}

function proofs() {
  inflight ??= countProofs().finally(() => (inflight = null));
  return inflight;
}

async function meIds() {
  const r = await hubRest<{ pagination?: { total?: string } }>("/metaearth/did/did_infos?pagination.limit=1&pagination.count_total=true");
  const n = Number(r.pagination?.total);
  if (!Number.isFinite(n)) throw new Error("x/did gave no total");
  return n;
}

const reason = (e: unknown) => (e instanceof Error && e.name === "TimeoutError" ? "testnet did not answer in time" : "testnet read failed");

export async function getStats(): Promise<Stats> {
  const [m, p] = await Promise.allSettled([meIds(), proofs()]);
  const errors: Stats["errors"] = {};
  if (m.status === "rejected") errors.meIds = reason(m.reason);
  if (p.status === "rejected") errors.proofs = reason(p.reason);
  return {
    updatedAt: new Date().toISOString(),
    meIds: m.status === "fulfilled" ? m.value : null,
    proofs: p.status === "fulfilled" ? p.value : null,
    projects: null,
    doctorFixes: null,
    groups: null,
    errors,
  };
}
