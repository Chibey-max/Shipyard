"use client";

import { useEffect, useRef } from "react";

/**
 * Marks its element with data-in once it scrolls into view, so CSS can play an entrance.
 * Without JavaScript, or with reduced motion, the content is simply shown.
 */
export function Reveal({ as: Tag = "div", className, children, threshold = 0.3, ...rest }: { as?: "div" | "ol" | "ul" | "figure"; className?: string; children: React.ReactNode; threshold?: number } & React.HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.dataset.in = "";
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return (
    // @ts-expect-error the ref fits every tag this component allows
    <Tag ref={ref} className={className} data-reveal="" {...rest}>
      {children}
    </Tag>
  );
}
