"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function RetryButton({ label = "Try again" }: { label?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" className="btn btn-primary" disabled={pending} onClick={() => start(() => router.refresh())}>
      {pending ? "Retrying" : label}
    </button>
  );
}
