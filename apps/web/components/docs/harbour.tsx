"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

/**
 * The yard's look for the reading pages (docs and templates): the same display faces as the 3D rooms, a band cut from a
 * still of the yard (day or night, picked by the theme), and the scroll motion that walks a reader down a long page.
 */

const FONTS = [
  "https://fonts.googleapis.com/css2?family=EB+Garamond:wght@500;600;700&display=swap",
  `https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&text=${encodeURIComponent("一二三四五六七八九十港務局龍骨文庫船塢")}&display=swap`,
];

export function HarbourFonts() {
  return (
    <>
      {FONTS.map((href) => (
        <link key={href} rel="stylesheet" href={href} precedence="default" />
      ))}
    </>
  );
}

export type Still = "office" | "keel" | "open";

/** A full-width still of the yard that drifts slower than the page. The art is a CSS background, so only the theme's picture downloads. */
export function HarbourBand({ still, className, children }: { still: Still; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("hb-band", className)} data-still={still}>
      <div className="hb-art" aria-hidden />
      <div className="hb-fret" aria-hidden />
      {children}
    </div>
  );
}

/**
 * Scroll motion for a reading page, started again on every route change:
 * - blocks rise into place as they come on screen (`.rv` then `.is-in`), a few at a time
 * - the rope under the nav fills as the page is read, with the yard's junk riding its end (`--read`)
 * - a numbered steps rail fills down to the step being read (`--fill`)
 * Nothing moves for readers who ask for reduced motion: every block is simply shown.
 */
export function HarbourMotion({ selector }: { selector: string }) {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const blocks = [...document.querySelectorAll<HTMLElement>(selector)];
    let io: IntersectionObserver | undefined;

    if (!still && "IntersectionObserver" in window) {
      let batch = 0;
      let tick = 0;
      io = new IntersectionObserver(
        (entries) => {
          const now = performance.now();
          if (now - tick > 120) batch = 0;
          tick = now;
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            const el = e.target as HTMLElement;
            el.style.setProperty("--rv-d", `${Math.min(batch++, 6) * 70}ms`);
            el.classList.add("is-in");
            io?.unobserve(el);
          }
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
      );
      for (const el of blocks) {
        el.classList.add("rv");
        io.observe(el);
      }
    } else {
      for (const el of blocks) el.classList.add("is-in");
    }

    const rails = [...document.querySelectorAll<HTMLElement>(".docs-steps")];
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = root.scrollHeight - window.innerHeight;
      root.style.setProperty("--read", String(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0));
      const mid = window.innerHeight * 0.55;
      for (const r of rails) {
        const b = r.getBoundingClientRect();
        r.style.setProperty("--fill", String(Math.min(1, Math.max(0, (mid - b.top) / b.height))));
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      io?.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      for (const el of blocks) el.classList.remove("rv", "is-in");
    };
  }, [pathname, selector]);

  return (
    <div className="hb-rope" aria-hidden>
      <span className="hb-rope-line" />
      <span className="hb-rope-ship">
        <svg viewBox="0 0 24 24">
          <path d="M12 3v12M12 4.5l6 8.5h-6M12 6l-4.5 7H12" />
          <path d="M3.5 16h17l-2.6 4H6.1z" />
        </svg>
      </span>
    </div>
  );
}
