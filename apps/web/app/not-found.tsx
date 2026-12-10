import type { Metadata } from "next";
import { ErrorPage } from "@/components/site/error-page";

export const metadata: Metadata = { title: "Not found | Shipyard" };

export default function NotFound() {
  return <ErrorPage kind="notfound" />;
}
