"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { NetworkPill } from "@/components/shipyard/network-pill";
import { NAV_LINKS } from "@/lib/site";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

/**
 * The Forge Gate nav: a seal, five uppercase links that drop in on the landing, and the network light.
 * It sits clear over dark art ([data-nav-over]), turns into a solid band over pages, and slides
 * away on scroll down.
 */
export function Nav() {
  const pathname = usePathname();
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let lastY = window.scrollY;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const h = el.offsetHeight;
      const over = document.querySelector("[data-nav-over]");
      const onArt = !!over && over.getBoundingClientRect().bottom > h;
      el.dataset.tone = onArt ? "stage" : "page";
      el.dataset.solid = String(!onArt && y > 8);
      const dy = y - lastY;
      if (y < 96) el.dataset.hidden = "false";
      else if (Math.abs(dy) > 6) el.dataset.hidden = String(dy > 0);
      if (Math.abs(dy) > 6 || y < 96) lastY = y;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const show = () => (el.dataset.hidden = "false");
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    el.addEventListener("focusin", show);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      el.removeEventListener("focusin", show);
      cancelAnimationFrame(raf);
    };
  }, [pathname]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header ref={ref} className="site-nav" data-hidden="false" data-tone={pathname === "/" ? "stage" : "page"} data-solid="false">
      <nav aria-label="Main" className="site-nav-bar">
        <Logo word={pathname !== "/"} />

        <ul className="site-nav-links">
          {NAV_LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} data-nav-link aria-current={isActive(l.href) ? "page" : undefined}>
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="site-nav-end">
          <span data-nav-fade className="max-[420px]:hidden">
            <NetworkPill compact className="h-7 border-transparent bg-transparent px-1.5 hover:bg-transparent" />
          </span>
          <span data-nav-fade className="site-nav-theme">
            <ThemeToggle />
          </span>
        </div>
      </nav>
    </header>
  );
}
