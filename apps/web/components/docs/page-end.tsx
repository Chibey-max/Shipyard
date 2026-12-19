"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowIcon } from "@/components/icons";
import { docHref, neighbours, REPO_EDIT } from "@/lib/docs";

/** Under every docs page: previous and next, and a small "Ask Doctor" box. */
export function DocsPageEnd() {
  const pathname = usePathname();
  const slug = pathname.replace(/^\/docs\/?/, "");
  const { prev, next } = neighbours(slug);
  const [q, setQ] = useState("");
  const router = useRouter();

  return (
    <div className="mt-16 space-y-8">
      <nav aria-label="Previous and next page" className="grid gap-3 sm:grid-cols-2">
        {prev ? (
          <Link href={docHref(prev.slug)} className="card group block p-4 transition-colors hover:border-accent/50">
            <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
              <ArrowIcon className="size-3.5 rotate-180" /> Previous
            </span>
            <span className="mt-1 block text-[15.5px] font-medium text-text group-hover:text-accent-text">{prev.title}</span>
          </Link>
        ) : (
          <span className="hidden sm:block" />
        )}
        {next && (
          <Link href={docHref(next.slug)} className="card group block p-4 text-right transition-colors hover:border-accent/50">
            <span className="flex items-center justify-end gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
              Next <ArrowIcon className="size-3.5" />
            </span>
            <span className="mt-1 block text-[15.5px] font-medium text-text group-hover:text-accent-text">{next.title}</span>
          </Link>
        )}
      </nav>

      <form
        className="card p-5"
        onSubmit={(e) => {
          e.preventDefault();
          const text = q.trim();
          router.push(text ? `/doctor?q=${encodeURIComponent(text)}` : "/doctor");
        }}
      >
        <label htmlFor="ask-doctor" className="text-[15.5px] font-semibold tracking-[-0.01em]">
          Stuck on an error?
        </label>
        <p className="mt-1 text-[14px] text-muted">Paste it and Doctor answers with the cause, the fix and its sources.</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            id="ask-doctor"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="fee must greater than or equal 10000umec"
            className="h-11 min-w-0 flex-1 rounded-[2px] border border-line-strong bg-bg px-3 font-mono text-[13.5px] text-text outline-none placeholder:text-muted/60 focus:border-accent"
          />
          <button type="submit" className="btn btn-primary btn-sm h-11">
            Ask Doctor
          </button>
        </div>
      </form>

      <p className="text-[13px] text-muted">
        Something wrong or missing on this page?{" "}
        <a className="docs-link" href={REPO_EDIT} target="_blank" rel="noreferrer">
          Open an issue on GitHub
        </a>
        .
      </p>
    </div>
  );
}
