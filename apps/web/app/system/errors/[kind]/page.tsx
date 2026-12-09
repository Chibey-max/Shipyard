import { notFound } from "next/navigation";
import { ErrorPage, type ErrorKind } from "@/components/site/error-page";

const KINDS: ErrorKind[] = ["notfound", "network", "maintenance"];

export function generateStaticParams() {
  return KINDS.map((kind) => ({ kind }));
}

/** Each error page kind on its own URL, for review: /system/errors/notfound, /network, /maintenance. */
export default async function ErrorPreview({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!KINDS.includes(kind as ErrorKind)) notFound();
  return <ErrorPage kind={kind as ErrorKind} until={kind === "maintenance" ? "18:00 UTC, 9 Dec" : undefined} />;
}
