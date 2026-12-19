"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DOC_GROUPS, docHref } from "@/lib/docs";
import { cn } from "@/lib/utils";
import { SearchButton } from "./search";

function Links() {
  const pathname = usePathname();
  return (
    <nav aria-label="Docs">
      {DOC_GROUPS.map((g) => (
        <div key={g.title} className="mb-6 last:mb-0">
          <p className="mb-2 pl-4 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-muted/80">{g.title}</p>
          <ul className="space-y-0.5 border-l border-line">
            {g.pages.map((p) => {
              const href = docHref(p.slug);
              const active = pathname === href;
              return (
                <li key={p.slug}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "-ml-px block border-l py-1.5 pl-4 pr-2 text-[14px] leading-snug transition-colors",
                      active ? "border-accent font-medium text-text" : "border-transparent text-muted hover:border-line-strong hover:text-text",
                    )}
                  >
                    {p.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Left column on wide screens. */
export function DocsSidebar() {
  return (
    <div className="sticky top-28 max-h-[calc(100dvh-8rem)] overflow-y-auto pb-10 pr-2">
      <SearchButton className="mb-7 w-full" />
      <Links />
    </div>
  );
}

/** Below 1024 px: a bar with search and a sheet holding the same links. It sits under the site nav, and moves up to the top when the nav slides away. */
export function DocsMobileBar() {
  const pathname = usePathname();
  // The site nav is 64 px on tablets and taller on phones, where its links wrap under the logo: dock exactly under it.
  useEffect(() => {
    const nav = document.querySelector<HTMLElement>(".site-nav");
    if (!nav) return;
    const set = () => document.documentElement.style.setProperty("--site-nav-h", `${nav.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(nav);
    return () => ro.disconnect();
  }, []);
  const current = DOC_GROUPS.flatMap((g) => g.pages).find((p) => docHref(p.slug) === pathname);
  return (
    <div className="docs-mbar z-30 -mx-[clamp(20px,4vw,40px)] mb-8 flex items-center gap-2 border-b border-line bg-bg/92 px-[clamp(20px,4vw,40px)] py-2.5 backdrop-blur-md lg:hidden">
      <Sheet>
        <SheetTrigger className="btn btn-quiet btn-sm min-w-0 flex-1 justify-between normal-case tracking-normal">
          <span className="truncate text-[14px] font-medium">{current?.title ?? "Docs"}</span>
          <span aria-hidden className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
            Menu
          </span>
        </SheetTrigger>
        <SheetContent className="p-5">
          <SheetTitle className="sr-only">Docs pages</SheetTitle>
          <SheetLinks />
        </SheetContent>
      </Sheet>
      <SearchButton compact />
    </div>
  );
}

function SheetLinks() {
  return (
    <div>
      {DOC_GROUPS.map((g) => (
        <div key={g.title} className="mb-5 last:mb-0">
          <p className="mb-2 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-muted/80">{g.title}</p>
          <ul className="grid gap-0.5">
            {g.pages.map((p) => (
              <li key={p.slug}>
                <SheetClose asChild>
                  <Link href={docHref(p.slug)} className="block rounded-[2px] px-3 py-2.5 text-[15px] text-text hover:bg-raised">
                    {p.title}
                  </Link>
                </SheetClose>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
