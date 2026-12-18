import type { Metadata } from "next";
import "../docs.css";
import { DocsPageEnd } from "@/components/docs/page-end";
import { DocsSearch } from "@/components/docs/search";
import { DocsMobileBar, DocsSidebar } from "@/components/docs/sidebar";
import { DocsToc } from "@/components/docs/toc";

export const metadata: Metadata = {
  title: { default: "Docs", template: "%s · Shipyard docs" },
  description: "Shipyard docs: the ME ID kits for Rust and Solidity, the SDK, CLI, MCP server, Doctor, the Telegram bot and the ME testnet reference.",
};

/** Three columns on wide screens: pages, the page, and "On this page". One column with a menu bar on phones. */
export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <DocsSearch>
      <div className="container-x pb-24 pt-28 sm:pt-32">
        <DocsMobileBar />
        <div className="grid gap-12 lg:grid-cols-[232px_minmax(0,1fr)] xl:grid-cols-[232px_minmax(0,1fr)_200px]">
          <aside className="hidden lg:block">
            <DocsSidebar />
          </aside>
          <div className="min-w-0">
            <article id="docs-article" className="max-w-[760px]">
              {children}
            </article>
            <div className="max-w-[760px]">
              <DocsPageEnd />
            </div>
          </div>
          <aside className="hidden xl:block">
            <DocsToc />
          </aside>
        </div>
      </div>
    </DocsSearch>
  );
}
