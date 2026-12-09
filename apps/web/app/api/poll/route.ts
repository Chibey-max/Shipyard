import { getPoll } from "@/lib/poll";

export const dynamic = "force-dynamic";

/** The live demo poll read from ME testnet. */
export async function GET() {
  try {
    return Response.json(await getPoll(), { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=600" } });
  } catch {
    return Response.json({ error: "The testnet EVM did not answer. Try again in a minute." }, { status: 503 });
  }
}
