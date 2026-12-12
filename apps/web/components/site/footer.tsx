import Link from "next/link";
import { ExternalIcon } from "@/components/icons";
import { NetworkPill } from "@/components/shipyard/network-pill";
import { FOOTER_COLUMNS } from "@/lib/site";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container-x grid gap-14 pb-10 pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-20">
        <div className="max-w-[420px]">
          <Logo />
          <p className="mt-4 text-[15px] leading-relaxed text-muted">
            The developer toolkit for ME Network. ME ID in one line of Rust or Solidity, a Doctor for every error, and an MCP server for your AI agent.
          </p>
          <TitleBlock />
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4">
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <h2 className="mono-label mb-4">{col.title}</h2>
              <ul className="space-y-2.5">
                {col.title === "Network" && (
                  <li>
                    <NetworkPill className="-ml-px" />
                  </li>
                )}
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.external ? (
                      <a href={l.href} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-1 text-[14.5px] text-text/85 transition-colors hover:text-text">
                        {l.label}
                        <ExternalIcon className="size-3.5 text-muted transition-transform duration-200 group-hover:-translate-y-px group-hover:translate-x-px" />
                      </a>
                    ) : (
                      <Link href={l.href} className="text-[14.5px] text-text/85 transition-colors hover:text-text">
                        {l.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-line">
        <div className="container-x flex flex-col gap-4 py-6 text-[13.5px] text-muted sm:flex-row sm:items-center">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-text">Built for ME Network</span>
            <span aria-hidden className="h-3 w-px bg-line-strong" />
            <span>MetaEarth Hackathon 2026: HARBOR</span>
            <span aria-hidden className="h-3 w-px bg-line-strong" />
            <span>MIT licence</span>
          </p>
          <ThemeToggle className="sm:ml-auto" />
        </div>
      </div>
      <p aria-hidden className="footer-word">
        Shipyard
      </p>
    </footer>
  );
}

/** The title block from the corner of a technical drawing, filled with the network's real constants. */
function TitleBlock() {
  const cells: [string, string, string?][] = [
    ["Drawing", "Shipyard toolkit", "col-span-2"],
    ["Rev", "0.1"],
    ["Chain", "mechain_400-1", "col-span-2"],
    ["EVM", "400"],
    ["Unit", "1 MEC = 10⁸ umec", "col-span-2"],
    ["Coin", "118"],
  ];
  return (
    <dl className="mt-8 grid grid-cols-3 overflow-hidden border border-line-strong font-mono text-[12px]">
      {cells.map(([k, v, span], i) => (
        <div key={k} className={`${span ?? ""} border-line-strong px-3 py-2.5 ${i % 2 === 0 ? "border-r" : ""} ${i < 4 ? "border-b" : ""}`}>
          <dt className="text-[11px] uppercase tracking-[0.14em] text-muted">{k}</dt>
          <dd className="mt-0.5 text-text">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
