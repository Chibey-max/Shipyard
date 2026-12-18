"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type Item = { id: string; text: string; level: number };

/** "On this page": the page's h2 and h3 headings, with the one being read marked. */
export function DocsToc() {
  const pathname = usePathname();
  const [items, setItems] = useState<Item[]>([]);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const heads = [...document.querySelectorAll<HTMLElement>("#docs-article [data-toc]")];
    setItems(heads.map((h) => ({ id: h.id, text: h.textContent?.replace(/#$/, "").trim() ?? "", level: h.dataset.level === "3" ? 3 : 2 })));
    setActive(heads[0]?.id ?? null);
    if (!heads.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (seen[0]) setActive(seen[0].target.id);
      },
      { rootMargin: "-96px 0px -66% 0px" },
    );
    heads.forEach((h) => io.observe(h));
    return () => io.disconnect();
  }, [pathname]);

  if (items.length < 2) return null;
  return (
    <nav aria-label="On this page" className="sticky top-28">
      <p className="mb-3 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-muted/80">On this page</p>
      <ul className="space-y-0.5 border-l border-line">
        {items.map((it) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              className={cn(
                "-ml-px block border-l py-1 text-[13px] leading-snug transition-colors",
                it.level === 3 ? "pl-7" : "pl-4",
                active === it.id ? "border-accent text-text" : "border-transparent text-muted hover:text-text",
              )}
            >
              {it.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
