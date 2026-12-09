import { ExternalIcon, FileIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

/** A source Doctor used: the exact file in the exact repo, with the line. */
export function SourceCard({ repo, path, line, href, className }: { repo: string; path: string; line?: string; href: string; className?: string }) {
  const parts = path.split("/");
  const file = parts.pop();
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cn("group flex items-start gap-3 rounded-[3px] border border-line bg-surface p-3.5 transition-colors hover:border-accent/50 hover:bg-raised", className)}
    >
      <span className="grid size-9 flex-none place-items-center rounded-[3px] border border-line bg-bg/40 text-muted group-hover:text-accent-text">
        <FileIcon className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-mono text-[11.5px] tracking-[0.04em] text-muted">{repo}</span>
        <span className="mt-0.5 block truncate font-mono text-[13.5px]">
          <span className="text-muted">{parts.length ? `${parts.join("/")}/` : ""}</span>
          <span className="text-text">{file}</span>
        </span>
        {line && <span className="mt-1 inline-block rounded-full border border-line px-2 py-px font-mono text-[11px] text-muted">{line}</span>}
      </span>
      <ExternalIcon className="mt-1 size-4 flex-none text-muted transition-transform duration-200 group-hover:-translate-y-px group-hover:translate-x-px group-hover:text-text" />
    </a>
  );
}
