import { getStats } from "@/lib/stats";

export const dynamic = "force-dynamic";

/** Landing counters. Numbers come from ME testnet; a counter with no source yet is null, never a guess. */
export async function GET() {
  const stats = await getStats();
  return Response.json(stats, { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=300" } });
}
