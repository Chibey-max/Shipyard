import { getNpmDownloads } from "@/lib/npm";

export const dynamic = "force-dynamic";

/** Downloads of Shipyard's six npm packages, as npm counts them. npm updates its counts once a day. */
export async function GET() {
  try {
    const downloads = await getNpmDownloads();
    return Response.json(downloads, { headers: { "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
  } catch {
    return Response.json({ error: "npm did not answer" }, { status: 502 });
  }
}
