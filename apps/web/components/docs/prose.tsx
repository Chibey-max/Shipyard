import Link from "next/link";
import { ExternalIcon } from "@/components/icons";
import { explorerAddress } from "@/lib/me";
import { DOC_GROUPS, pageFor } from "@/lib/docs";
import { cn } from "@/lib/utils";

/** Heading ids: "Install the kit" -> "install-the-kit". The "On this page" list reads them. */
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[`'"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const NUMERALS = "一二三四五六七八九十";

/** The top of a docs page: its group's seal numeral and name, the title and the lead, over a fret rule. */
export function DocHeader({ slug, eyebrow }: { slug: string; eyebrow: string }) {
  const page = pageFor(slug);
  const group = DOC_GROUPS.findIndex((g) => g.pages.some((p) => p.slug === slug));
  return (
    <header className="docs-head pb-8">
      <p className="hb-eyebrow">
        <span className="hb-seal" aria-hidden>
          {NUMERALS[Math.max(0, group)]}
        </span>
        <span className="hb-lbl">
          <span>Docs</span>
          {eyebrow}
        </span>
      </p>
      <h1 className="page-title docs-title mt-4">{page?.title}</h1>
      {page?.summary && <p className="mt-4 max-w-[62ch] text-[17.5px] leading-relaxed text-muted">{page.summary}</p>}
    </header>
  );
}

export function H2({ children, id }: { children: string; id?: string }) {
  const anchor = id ?? slugify(children);
  return (
    <h2 id={anchor} data-toc className="group mt-14 scroll-mt-28 text-[26px] font-semibold tracking-[-0.02em] [font-stretch:104%]">
      <a href={`#${anchor}`} className="no-underline">
        {children}
        <span aria-hidden className="ml-2 text-accent-text opacity-0 transition-opacity group-hover:opacity-100">
          #
        </span>
      </a>
    </h2>
  );
}

export function H3({ children, id }: { children: string; id?: string }) {
  const anchor = id ?? slugify(children);
  return (
    <h3 id={anchor} data-toc data-level="3" className="mt-9 scroll-mt-28 text-[19px] font-semibold tracking-[-0.01em]">
      {children}
    </h3>
  );
}

/** Body copy with inline code, links and lists styled for reading. */
export function Prose({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("docs-prose", className)}>{children}</div>;
}

/** A gap between blocks: code, tables and callouts sit 1.5rem apart in the flow. */
export function Block({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mt-6", className)}>{children}</div>;
}

/** A table that scrolls sideways on phones instead of squeezing. */
export function Table({ head, rows, className }: { head: string[]; rows: React.ReactNode[][]; className?: string }) {
  return (
    <div className={cn("docs-table mt-6 overflow-x-auto rounded-[3px] border border-line", className)}>
      <table className="w-full min-w-[520px] border-collapse text-left text-[14.5px]">
        <thead>
          <tr className="border-b border-line bg-surface">
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line last:border-0 align-top">
              {r.map((c, j) => (
                <td key={j} className={cn("px-4 py-3 leading-relaxed", j === 0 ? "text-text" : "text-muted")}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Numbered steps with a rail, for anything done in order. */
export function Steps({ children }: { children: React.ReactNode }) {
  return <ol className="docs-steps mt-6">{children}</ol>;
}

export function Step({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li className="docs-step">
      <h3 id={slugify(title)} data-toc data-level="3" className="scroll-mt-28 text-[18px] font-semibold tracking-[-0.01em]">
        {title}
      </h3>
      <div className="docs-prose mt-2">{children}</div>
    </li>
  );
}

/** Inline code. */
export function C({ children }: { children: React.ReactNode }) {
  return <code className="docs-code">{children}</code>;
}

/** A link to another docs page by slug. */
export function DocLink({ slug, children }: { slug: string; children?: React.ReactNode }) {
  return (
    <Link href={slug ? `/docs/${slug}` : "/docs"} className="docs-link">
      {children ?? pageFor(slug)?.title}
    </Link>
  );
}

/** An outside link, marked as one. */
export function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="docs-link inline-flex items-center gap-1">
      {children}
      <ExternalIcon className="size-3.5 flex-none opacity-70" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

/** A contract or wallet address that opens in the ME testnet explorer. */
export function Addr({ value }: { value: string }) {
  return (
    <a href={explorerAddress(value)} target="_blank" rel="noreferrer" className="docs-code break-all hover:text-accent-text" title="Open in the ME testnet explorer">
      {value}
    </a>
  );
}

/** Cards that point to other pages, for overviews and "next steps". */
export function CardGrid({ children }: { children: React.ReactNode }) {
  return <div className="mt-6 grid gap-3 sm:grid-cols-2">{children}</div>;
}

export function LinkCard({ href, title, children, kicker }: { href: string; title: string; children: React.ReactNode; kicker?: string }) {
  const external = href.startsWith("http");
  const body = (
    <>
      {kicker && <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-accent-text">{kicker}</span>}
      <span className="mt-1 block text-[16.5px] font-semibold tracking-[-0.01em] text-text">{title}</span>
      <span className="mt-1.5 block text-[14.5px] leading-relaxed text-muted">{children}</span>
    </>
  );
  const cls = "card block p-5 transition-colors hover:border-accent/50 hover:bg-raised focus-visible:border-accent";
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className={cls}>
      {body}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {body}
    </Link>
  );
}
