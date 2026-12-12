"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { ArrowIcon, GitHubIcon } from "@/components/icons";
import { NetworkDetails, NetworkPill, useNetworkStatus } from "@/components/shipyard/network-pill";
import { GET_STARTED, NAV_LINKS, REPO_URL } from "@/lib/site";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

/**
 * The Forge Gate nav: a seal, five uppercase links that drop in on the landing, and a two-line menu.
 * It sits clear over dark art ([data-nav-over]), turns into a solid band over pages, and slides
 * away on scroll down.
 */
export function Nav() {
  const pathname = usePathname();
  const ref = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const openRef = useRef(open);
  openRef.current = open;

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
      else if (Math.abs(dy) > 6) el.dataset.hidden = String(dy > 0 && !openRef.current);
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
          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger asChild>
              <button type="button" className="site-nav-menu" data-nav-fade aria-label={open ? "Close menu" : "Menu"}>
                <span />
                <span />
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="sheet-overlay fixed inset-0 z-[55] bg-[#121110]/60" />
              <Dialog.Content className="site-menu" data-theme="dark">
                <Menu isActive={isActive} />
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </nav>
    </header>
  );
}

function Menu({ isActive }: { isActive: (href: string) => boolean }) {
  const status = useNetworkStatus();
  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-center justify-between">
        <Dialog.Title className="font-display text-[12px] uppercase tracking-[0.2em] text-[#ede3da]/60">Menu</Dialog.Title>
        <Dialog.Description className="sr-only">Pages, network status and settings</Dialog.Description>
        <Dialog.Close className="site-nav-menu" data-state="open" aria-label="Close menu">
          <span />
          <span />
        </Dialog.Close>
      </div>
      <ul className="mt-8">
        {NAV_LINKS.map((l, i) => (
          <li key={l.href}>
            <Dialog.Close asChild>
              <Link href={l.href} className="site-menu-link group" aria-current={isActive(l.href) ? "page" : undefined}>
                <span className="n">{String(i + 1).padStart(2, "0")}</span>
                {l.label}
                <ArrowIcon className="ml-auto size-5 self-center opacity-60 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </Dialog.Close>
          </li>
        ))}
      </ul>
      <div className="mt-8 border border-[#ede3da]/12 p-4">
        <NetworkDetails s={status} />
      </div>
      <div className="mt-auto flex items-center gap-3 pt-8">
        <ThemeToggle />
        <a href={REPO_URL} target="_blank" rel="noreferrer" className="icon-btn" aria-label="Shipyard on GitHub">
          <GitHubIcon className="size-[19px]" />
        </a>
        <Dialog.Close asChild>
          <Link href={GET_STARTED} className="btn btn-primary ml-auto flex-1">
            Get started
          </Link>
        </Dialog.Close>
      </div>
    </div>
  );
}
