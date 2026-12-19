import type { Metadata } from "next";
import "../docs.css";
import { HarbourBand, HarbourFonts, HarbourMotion } from "@/components/docs/harbour";
import { DocsPageEnd } from "@/components/docs/page-end";
import { DocsSearch } from "@/components/docs/search";
import { DocsMobileBar, DocsSidebar } from "@/components/docs/sidebar";
import { DocsToc } from "@/components/docs/toc";

export const metadata: Metadata = {
  title: { default: "Docs", template: "%s · Shipyard docs" },
  description: "Shipyard docs: the ME ID kits for Rust and Solidity, the SDK, CLI, MCP server, Doctor, the Telegram bot and the ME testnet reference.",
};

/** The blocks that rise into place as a docs page is scrolled. */
const REVEAL = "#docs-article > :not(.docs-steps), #docs-article .docs-step, .docs-end > div > *";

/**
 * Under the nav, a still of the yard's harbour office (港務局), where the charts are kept. Then three columns on wide
 * screens: pages, the page, and "On this page". One column with a menu bar on phones.
 */
export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <DocsSearch>
      <div className="hb-page">
        <HarbourFonts />
        <HarbourMotion selector={REVEAL} />
        <HarbourBand still="office" className="docs-band">
          <span className="hb-banner" aria-hidden>
            <span>文</span>
            <span>庫</span>
          </span>
        </HarbourBand>
        <div className="docs-shell container-x pb-24">
          <DocsMobileBar />
          <div className="grid gap-12 lg:grid-cols-[232px_minmax(0,1fr)] xl:grid-cols-[232px_minmax(0,1fr)_200px]">
            <aside className="docs-side hidden lg:block">
              <DocsSidebar />
            </aside>
            <div className="min-w-0">
              <article id="docs-article" className="max-w-[760px]">
                {children}
              </article>
              <div className="docs-end max-w-[760px]">
                <DocsPageEnd />
              </div>
            </div>
            <aside className="docs-toc hidden xl:block">
              <DocsToc />
            </aside>
          </div>
        </div>
      </div>
    </DocsSearch>
  );
}
