import { DOCTOR_URL } from "@/lib/diagnose";

export const revalidate = 600;

/** GET: the Doctor API's index (files searched, when it was rebuilt) for "How Doctor knows ME". */
export async function GET() {
  try {
    const res = await fetch(new URL("/health", DOCTOR_URL), { headers: { "user-agent": "shipyard-web" }, signal: AbortSignal.timeout(15_000), next: { revalidate: 600 } });
    if (!res.ok) throw new Error(String(res.status));
    const h = (await res.json()) as { ok?: boolean; index?: { files?: number; chunks?: number; builtAt?: string; sources?: Record<string, number> } };
    return Response.json({ ok: !!h.ok, index: h.index ?? null }, { headers: { "cache-control": "public, s-maxage=600, stale-while-revalidate=3600" } });
  } catch {
    return Response.json({ ok: false, index: null }, { status: 503 });
  }
}
