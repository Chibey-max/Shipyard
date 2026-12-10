import type { Metadata } from "next";
import { ErrorPage } from "@/components/site/error-page";

export const metadata: Metadata = { title: "Maintenance | Shipyard", robots: { index: false } };

const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short", timeZone: "UTC", timeZoneName: "short" });

/** Shown for every page while MAINTENANCE_UNTIL is set (see proxy.ts). */
export default function Maintenance() {
  const until = process.env.MAINTENANCE_UNTIL;
  const d = until ? new Date(until) : null;
  return <ErrorPage kind="maintenance" until={d && !Number.isNaN(d.getTime()) ? fmt.format(d) : null} />;
}
