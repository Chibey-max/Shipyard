import { FileIcon } from "@/components/icons";
import { diffLines, tokenize, type Lang, type Token } from "@/lib/highlight";
import { cn } from "@/lib/utils";
import { CodeTabsClient } from "./code-tabs-client";
import { CopyButton } from "./copy-button";
import { NpmMark } from "./npm-mark";
import type { NpmPackage } from "@/lib/npm";

/** `npm` names the package the snippet installs: its download count shows under the code. */
type Snippet = { code: string; lang: Lang; title?: string; highlight?: number[]; npm?: NpmPackage | null };

function Lines({ lines, highlight = [], marks }: { lines: Token[][]; highlight?: number[]; marks?: (" " | "-" | "+")[] }) {
  const hl = new Set(highlight);
  return (
    <pre className="overflow-x-auto py-3.5 font-mono text-[13.5px] leading-[1.7]">
      <code className="grid min-w-max">
        {lines.map((toks, i) => {
          const mark = marks?.[i];
          return (
            <span
              key={i}
              data-hl={hl.has(i + 1) || undefined}
              data-mark={mark === "-" ? "del" : mark === "+" ? "add" : undefined}
              className={cn(
                "code-line relative flex pr-5",
                hl.has(i + 1) && "bg-raised shadow-[inset_2px_0_0_var(--accent)]",
                mark === "-" && "bg-error/10",
                mark === "+" && "bg-success/10",
              )}
            >
              <span aria-hidden className="w-11 flex-none select-none pr-4 text-right text-[12px] leading-[inherit] text-muted/60">
                {mark && mark !== " " ? <span className={mark === "-" ? "text-error-text" : "text-success-text"}>{mark}</span> : i + 1}
              </span>
              <span className="whitespace-pre">
                {toks.length ? toks.map((t, j) => (
                  <span key={j} style={{ color: t.color, fontStyle: t.italic ? "italic" : undefined }}>
                    {t.content}
                  </span>
                )) : " "}
              </span>
            </span>
          );
        })}
      </code>
    </pre>
  );
}

function Frame({ title, lang, copy, children, className, right }: { title?: string; lang?: string; copy: string; children: React.ReactNode; className?: string; right?: React.ReactNode }) {
  return (
    <figure className={cn("code-frame overflow-hidden rounded-[3px] border border-line bg-[var(--code-bg)]", className)}>
      <figcaption className="flex h-11 items-center gap-2 border-b border-line pl-4 pr-1.5">
        {title && (
          <span className="inline-flex min-w-0 items-center gap-1.5 font-mono text-[12.5px] text-text">
            <FileIcon className="size-4 flex-none text-muted" />
            <span className="truncate">{title}</span>
          </span>
        )}
        {right}
        {lang && <span className="ml-auto font-mono text-[11px] uppercase tracking-[0.14em] text-muted">{lang}</span>}
        <CopyButton text={copy} label="Copy the code" className={cn(!lang && "ml-auto")} />
      </figcaption>
      {children}
    </figure>
  );
}

/** A highlighted snippet with line numbers, highlighted lines and copy. */
export async function CodeBlock({ code, lang, title, highlight, npm, className }: Snippet & { className?: string }) {
  const lines = await tokenize(code, lang);
  return (
    <Frame title={title} lang={lang} copy={code} className={className}>
      <Lines lines={lines} highlight={highlight} />
      {npm && (
        <div className="code-npm">
          <NpmMark pkg={npm} />
        </div>
      )}
    </Frame>
  );
}

/** Language or package-manager tabs over several snippets. `npm` applies to every tab that does not name its own (null for none). */
export async function CodeTabs({ tabs, npm, className }: { tabs: (Snippet & { label: string })[]; npm?: NpmPackage; className?: string }) {
  const rendered = await Promise.all(
    tabs.map(async (t) => ({
      label: t.label,
      code: t.code,
      title: t.title,
      lang: t.lang,
      npm: t.npm === undefined ? npm : t.npm,
      body: <Lines lines={await tokenize(t.code, t.lang)} highlight={t.highlight} />,
    })),
  );
  return <CodeTabsClient tabs={rendered} className={className} />;
}

/** Before and after, as one unified diff: removed lines in red, added lines in green. */
export async function CodeDiff({ before, after, lang, title, className }: { before: string; after: string; lang: Lang; title?: string; className?: string }) {
  const [a, b] = await Promise.all([tokenize(before, lang), tokenize(after, lang)]);
  const ops = diffLines(before.replace(/\n$/, "").split("\n"), after.replace(/\n$/, "").split("\n"));
  const lines = ops.map((o) => (o.kind === "+" ? b[o.b!] : a[o.a!]));
  const marks = ops.map((o) => o.kind);
  const removed = marks.filter((m) => m === "-").length;
  const added = marks.filter((m) => m === "+").length;
  return (
    <Frame
      title={title}
      lang={lang}
      copy={after}
      className={className}
      right={
        <span className="ml-2 inline-flex gap-2 font-mono text-[12px]">
          <span className="text-error-text">-{removed}</span>
          <span className="text-success-text">+{added}</span>
        </span>
      }
    >
      <Lines lines={lines} marks={marks} />
    </Frame>
  );
}

export { Frame as CodeFrame, Lines as CodeLines };
