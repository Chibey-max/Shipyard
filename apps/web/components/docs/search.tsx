"use client";

import { Dialog as DialogPrimitive } from "radix-ui";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DOC_GROUPS, docHref, type DocPage } from "@/lib/docs";
import { cn } from "@/lib/utils";

const Ctx = createContext<(open: boolean) => void>(() => {});

type Hit = DocPage & { group: string };
const ALL: Hit[] = DOC_GROUPS.flatMap((g) => g.pages.map((p) => ({ ...p, group: g.title })));

/** Ranks pages for a query: every word must appear; title matches count most. */
function search(q: string): Hit[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return ALL;
  return ALL.map((p) => {
    const title = p.title.toLowerCase();
    const hay = `${title} ${p.summary.toLowerCase()} ${p.keywords.toLowerCase()} ${p.group.toLowerCase()}`;
    if (!words.every((w) => hay.includes(w))) return null;
    const score = words.reduce((s, w) => s + (title.startsWith(w) ? 6 : title.includes(w) ? 4 : p.keywords.toLowerCase().includes(w) ? 2 : 1), 0);
    return { p, score };
  })
    .filter((x): x is { p: Hit; score: number } => !!x)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.p);
}

/** Holds the search dialog and its Ctrl+K and "/" shortcuts for every docs page. */
export function DocsSearch({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const router = useRouter();
  const list = useRef<HTMLUListElement>(null);
  const hits = useMemo(() => search(q), [q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName));
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => setSel(0), [q]);
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${sel}"]`)?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const go = (p: Hit | undefined) => {
    if (!p) return;
    setOpen(false);
    setQ("");
    router.push(docHref(p.slug));
  };

  return (
    <Ctx.Provider value={setOpen}>
      {children}
      <DialogPrimitive.Root open={open} onOpenChange={(o) => (setOpen(o), o || setQ(""))}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="sheet-overlay fixed inset-0 z-[60] bg-bg/75 backdrop-blur-[2px]" />
          <DialogPrimitive.Content
            className="sheet fixed left-1/2 top-[12vh] z-[61] w-[min(640px,calc(100vw-24px))] -translate-x-1/2 overflow-hidden rounded-[3px] border border-line-strong bg-surface shadow-[var(--shadow-float)] outline-none"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") (e.preventDefault(), setSel((s) => Math.min(s + 1, hits.length - 1)));
              else if (e.key === "ArrowUp") (e.preventDefault(), setSel((s) => Math.max(s - 1, 0)));
              else if (e.key === "Enter") (e.preventDefault(), go(hits[sel]));
            }}
          >
            <DialogPrimitive.Title className="sr-only">Search the docs</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">Type to filter the pages, use the arrow keys to choose and Enter to open.</DialogPrimitive.Description>
            <div className="flex items-center gap-3 border-b border-line px-4">
              <SearchGlyph className="size-4 flex-none text-muted" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search the docs: deploy, sub-account, 8 decimals..."
                aria-label="Search the docs"
                aria-controls="docs-search-results"
                aria-activedescendant={hits[sel] ? `docs-hit-${sel}` : undefined}
                className="h-14 w-full bg-transparent text-[16px] text-text outline-none placeholder:text-muted/70"
              />
              <kbd className="hidden rounded-[2px] border border-line px-1.5 py-0.5 font-mono text-[11px] text-muted sm:block">Esc</kbd>
            </div>
            <ul id="docs-search-results" role="listbox" ref={list} className="max-h-[56vh] overflow-y-auto p-2">
              {hits.length === 0 && (
                <li className="px-3 py-8 text-center text-[14.5px] text-muted">
                  No page matches &ldquo;{q}&rdquo;. For an error message, try{" "}
                  <a className="docs-link" href={`/doctor?q=${encodeURIComponent(q)}`}>
                    Doctor
                  </a>
                  .
                </li>
              )}
              {hits.map((p, i) => (
                <li key={p.slug} id={`docs-hit-${i}`} role="option" aria-selected={i === sel} data-i={i}>
                  <button
                    type="button"
                    onMouseMove={() => setSel(i)}
                    onClick={() => go(p)}
                    className={cn("flex w-full flex-col items-start rounded-[2px] px-3 py-2.5 text-left", i === sel && "bg-raised")}
                  >
                    <span className="flex w-full items-baseline justify-between gap-3">
                      <span className="text-[15px] font-medium text-text">{p.title}</span>
                      <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted/80">{p.group}</span>
                    </span>
                    <span className="mt-0.5 text-[13.5px] text-muted">{p.summary}</span>
                  </button>
                </li>
              ))}
            </ul>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </Ctx.Provider>
  );
}

function SearchGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden className={className}>
      <circle cx="7" cy="7" r="4.75" />
      <path d="m10.5 10.5 3.5 3.5" strokeLinecap="round" />
    </svg>
  );
}

/** Opens the search. `compact` is the icon-only form for the phone bar. */
export function SearchButton({ className, compact }: { className?: string; compact?: boolean }) {
  const setOpen = useContext(Ctx);
  if (compact)
    return (
      <button type="button" onClick={() => setOpen(true)} aria-label="Search the docs" className={cn("btn btn-quiet btn-sm w-10 px-0", className)}>
        <SearchGlyph className="size-4" />
      </button>
    );
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className={cn("flex h-10 items-center gap-2.5 rounded-[2px] border border-line bg-surface px-3 text-left text-[14px] text-muted transition-colors hover:border-line-strong hover:text-text", className)}
    >
      <SearchGlyph className="size-4 flex-none" />
      <span className="flex-1">Search docs</span>
      <kbd className="rounded-[2px] border border-line px-1.5 py-px font-mono text-[11px]">Ctrl K</kbd>
    </button>
  );
}
