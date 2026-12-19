"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowIcon, CloseIcon, ExternalIcon, FileIcon } from "@/components/icons";
import { CopyButton } from "@/components/shipyard/copy-button";
import { LevelBadge } from "@/components/shipyard/level-badge";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { explorerAddress } from "@/lib/me";
import { LANG_LABEL, scaffoldCommand, type ShipyardTemplate, type TemplateLang } from "@/lib/templates";
import { cn } from "@/lib/utils";

/** Server-rendered code for each template variant, keyed `${id}:${lang}`. */
export type RenderedCode = Record<string, { preview: React.ReactNode; commands: React.ReactNode }>;

type Filter = "all" | TemplateLang;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "solidity", label: "Solidity" },
  { id: "rust", label: "Rust" },
];

const short = (a: string) => `${a.slice(0, a.startsWith("0x") ? 6 : 7)}…${a.slice(-4)}`;

export function TemplateGallery({ templates, code }: { templates: ShipyardTemplate[]; code: RenderedCode }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<{ id: string; lang: TemplateLang } | null>(null);

  const shown = useMemo(() => templates.filter((t) => filter === "all" || t.variants.some((v) => v.lang === filter)), [templates, filter]);
  const current = open ? templates.find((t) => t.id === open.id) : undefined;

  return (
    <>
      <div role="radiogroup" aria-label="Language" className="mt-10 inline-flex rounded-full border border-line p-1">
        {FILTERS.map((f) => {
          const count = f.id === "all" ? templates.length : templates.filter((t) => t.variants.some((v) => v.lang === f.id)).length;
          return (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                "h-9 rounded-full px-4 text-[14px] font-medium transition-colors",
                filter === f.id ? "bg-raised text-text" : "text-muted hover:text-text",
              )}
            >
              {f.label} <span className="ml-1 font-mono text-[12px] text-muted">{count}</span>
            </button>
          );
        })}
      </div>

      <ul className="tpl-grid mt-8 grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-[repeat(2,minmax(0,1fr))]" aria-live="polite">
        {shown.map((t) => {
          const lang: TemplateLang = filter === "all" ? t.variants[0]!.lang : filter;
          const variant = t.variants.find((v) => v.lang === lang)!;
          return (
            <li key={t.id} className="card ticks flex min-w-0 flex-col p-5 sm:p-7">
              <p className="eyebrow">
                <span className="eyebrow-index">{t.requirement}</span>
                <span className="eyebrow-rule" />
                {t.id}
              </p>
              <h2 className="mt-4 text-[22px] font-semibold leading-tight tracking-[-0.02em]">{t.name}</h2>
              <p className="mt-2 text-[15.5px] leading-relaxed text-muted">{t.summary}</p>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                {t.variants.map((v) => (
                  <span key={v.lang} className="chip">
                    {LANG_LABEL[v.lang]}
                  </span>
                ))}
                <LevelBadge level={t.minLevel} />
              </div>

              <div className="mt-5 flex items-center gap-2 rounded-[3px] border border-line bg-raised/60 py-1 pl-3 pr-1">
                <code className="min-w-0 flex-1 truncate font-mono text-[12.5px]">{scaffoldCommand(t.id, lang)}</code>
                <CopyButton text={scaffoldCommand(t.id, lang)} label={`Copy the ${t.name} command`} />
              </div>

              <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-6">
                <a
                  href={explorerAddress(variant.live)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-[14px] text-muted transition-colors hover:text-text"
                >
                  <span className="size-1.5 rounded-full bg-success-text" aria-hidden />
                  Live on testnet <span className="font-mono text-[12.5px]">{short(variant.live)}</span>
                  <ExternalIcon className="size-3.5" />
                </a>
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => setOpen({ id: t.id, lang })}>
                  View code
                  <ArrowIcon className="size-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <SheetContent className="inset-x-3 sm:left-auto sm:right-3 sm:w-[min(720px,calc(100vw-24px))] p-0">
          {current && open && (
            <Drawer
              t={current}
              lang={open.lang}
              onLang={(lang) => setOpen({ id: current.id, lang })}
              code={code[`${current.id}:${open.lang}`]}
            />
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

function Drawer({ t, lang, onLang, code }: { t: ShipyardTemplate; lang: TemplateLang; onLang: (l: TemplateLang) => void; code?: RenderedCode[string] }) {
  const v = t.variants.find((x) => x.lang === lang) ?? t.variants[0]!;
  return (
    <div>
      <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-surface px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <p className="font-mono text-[11.5px] uppercase tracking-[0.16em] text-muted">
            {t.requirement} · {t.id}
          </p>
          <SheetTitle className="mt-1 text-[20px] font-semibold tracking-[-0.02em]">{t.name}</SheetTitle>
          <SheetDescription className="mt-1 text-[14.5px] text-muted">{t.summary}</SheetDescription>
        </div>
        <SheetClose className="icon-btn flex-none" aria-label="Close">
          <CloseIcon className="size-4" />
        </SheetClose>
      </header>

      <div className="space-y-7 px-5 py-6 sm:px-6">
        {t.variants.length > 1 && (
          <div role="radiogroup" aria-label="Language" className="inline-flex rounded-full border border-line p-1">
            {t.variants.map((x) => (
              <button
                key={x.lang}
                type="button"
                role="radio"
                aria-checked={x.lang === v.lang}
                onClick={() => onLang(x.lang)}
                className={cn("h-8 rounded-full px-4 text-[13.5px] font-medium transition-colors", x.lang === v.lang ? "bg-raised text-text" : "text-muted hover:text-text")}
              >
                {LANG_LABEL[x.lang]}
              </button>
            ))}
          </div>
        )}

        <section>
          <h3 className="mono-label text-muted">How it works</h3>
          <ul className="mt-3 space-y-2 text-[14.5px] leading-relaxed">
            {t.howItWorks.map((h) => (
              <li key={h} className="flex gap-3">
                <span className="mt-[0.7em] h-px w-3 flex-none bg-accent" aria-hidden />
                {h}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h3 className="mono-label text-muted">Files</h3>
          <ul className="mt-3 grid gap-1 font-mono text-[12.5px] sm:grid-cols-2">
            {v.files.map((f) => (
              <li key={f} className={cn("flex items-center gap-2", f === v.previewFile ? "text-text" : "text-muted")}>
                <FileIcon className="size-3.5 flex-none" />
                {f}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h3 className="mono-label text-muted">The ME ID check</h3>
          <div className="mt-3">{code?.preview}</div>
        </section>

        <section>
          <h3 className="mono-label text-muted">Create, test, deploy</h3>
          <div className="mt-3">{code?.commands}</div>
          <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
            Put a throwaway testnet key in {v.lang === "solidity" ? "SHIPYARD_EVM_KEY" : "SHIPYARD_MNEMONIC"} first. Install the CLI with{" "}
            <code className="font-mono text-text">npm i -g @shipyard-me/cli</code>.
          </p>
        </section>

        <div className="flex flex-wrap gap-2 border-t border-line pt-6">
          <a href={explorerAddress(v.live)} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
            Open {v.liveLabel}
            <ExternalIcon className="size-4" />
          </a>
          <Link href={`/docs/templates#${t.id}`} className="btn btn-quiet btn-sm">
            Read the docs
          </Link>
        </div>
      </div>
    </div>
  );
}
