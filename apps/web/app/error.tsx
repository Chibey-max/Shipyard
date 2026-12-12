"use client";

import { useEffect } from "react";
import { ErrorPage } from "@/components/site/error-page";

/** Anything that throws while a page renders. On this site that is nearly always a testnet read. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <ErrorPage
      kind="network"
      action={
        <button type="button" className="btn btn-primary" onClick={reset}>
          Try again
        </button>
      }
    />
  );
}
