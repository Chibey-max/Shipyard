/* eslint-disable @next/next/no-img-element -- the art is served by the design's image proxy */
import Link from "next/link";
import { ExternalIcon } from "@/components/icons";
import { FORGE } from "@/lib/forge";
import { REPO_URL } from "@/lib/site";
import { cn } from "@/lib/utils";

export type ErrorKind = "notfound" | "network" | "maintenance";

const COPY: Record<ErrorKind, { code: string; eyebrow: string; title: string; body: string }> = {
  notfound: { code: "404", eyebrow: "Berth not found", title: "This berth is empty.", body: "The page you asked for is not here. It may have moved, or the link may be wrong." },
  network: { code: "503", eyebrow: "ME testnet", title: "Can't reach the ME testnet.", body: "ME's public gateways are not answering right now. Your data is fine; nothing was sent. Try again in a minute." },
  maintenance: { code: "Dry dock", eyebrow: "Maintenance", title: "In dry dock for a moment.", body: "Shipyard is being updated. Everything on chain is untouched." },
};

/** One error page, three kinds, at the gate. Always dark: it sits on the art. */
export function ErrorPage({ kind, action, until }: { kind: ErrorKind; action?: React.ReactNode; until?: string | null }) {
  const c = COPY[kind];
  return (
    <section className="error-page" data-theme="dark" data-nav-over>
      <img className="error-art" src={FORGE.hero} alt="" decoding="async" />
      <div aria-hidden className="error-shade" />
      <div className="container-x relative flex min-h-[100svh] flex-col justify-center pb-24 pt-36">
        <p className="eyebrow">
          <span className="eyebrow-index">{c.code}</span>
          <span className="eyebrow-rule" />
          {c.eyebrow}
        </p>
        <h1 className="error-title">{c.title}</h1>
        <p className="mt-5 max-w-[40ch] text-[17px] leading-relaxed text-text/85">{c.body}</p>
        {kind === "maintenance" && (
          <p className="mt-4 font-mono text-[13px]">
            <span className="text-muted">Expected back: </span>
            {until ?? "within the hour"}
          </p>
        )}
        <div className={cn("mt-9 flex flex-wrap gap-3")}>
          {action}
          {kind === "notfound" && (
            <>
              <Link href="/" className="btn btn-primary">
                Back to home
              </Link>
              <a href={`${REPO_URL}#readme`} target="_blank" rel="noreferrer" className="btn btn-quiet bg-[#121110]/40">
                Read the docs
              </a>
            </>
          )}
          {kind === "network" && (
            <a href="https://www.explorer-testnet.me" target="_blank" rel="noreferrer" className="btn btn-quiet bg-[#121110]/40">
              Testnet explorer
              <ExternalIcon className="size-4" />
            </a>
          )}
          {kind === "maintenance" && (
            <a href="https://github.com/Chibey-max/Shipyard" target="_blank" rel="noreferrer" className="btn btn-quiet bg-[#121110]/40">
              Follow on GitHub
              <ExternalIcon className="size-4" />
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
