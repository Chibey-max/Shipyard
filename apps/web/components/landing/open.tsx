import { ExternalIcon, GitHubIcon } from "@/components/icons";
import { doctorScore } from "@/lib/doctor-score";
import { REPO_URL } from "@/lib/site";

/** Built in the open: the repo, how it is tested, Doctor's measured score and the licence. */
export function Open() {
  const s = doctorScore();
  const tiles: { k: string; v: React.ReactNode; d: string; href?: string }[] = [
    { k: "Source", v: "GitHub", d: "Chibey-max/Shipyard: every kit, template and service in one repository.", href: REPO_URL },
    { k: "Doctor test set", v: `${s.correct} of ${s.total}`, d: `ME errors in Doctor's test set handled right by its ${s.rules} rules, scored when this page was built.` },
    { k: "Checks", v: "4 CI pipelines", d: "Rust, Solidity and Node tests on every pull request, plus live testnet checks.", href: `${REPO_URL}/actions` },
    { k: "Licence", v: "MIT", d: "Use it, fork it, ship it.", href: `${REPO_URL}/blob/main/LICENSE` },
  ];
  return (
    <div className="grid gap-px overflow-hidden rounded-[3px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
      {tiles.map((t) => {
        const body = (
          <>
            <span className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
              {t.k}
              {t.href && <ExternalIcon className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />}
            </span>
            <span className="mt-6 flex items-center gap-2.5 text-[clamp(22px,2.2vw,28px)] font-semibold tracking-[-0.025em]">
              {t.k === "Source" && <GitHubIcon className="size-6 flex-none" />}
              <span className="truncate">{t.v}</span>
            </span>
            <span className="mt-2 block text-[14px] leading-relaxed text-muted">{t.d}</span>
          </>
        );
        return t.href ? (
          <a key={t.k} href={t.href} target="_blank" rel="noreferrer" className="group bg-surface p-5 transition-colors hover:bg-raised sm:p-6">
            {body}
          </a>
        ) : (
          <div key={t.k} className="bg-surface p-5 sm:p-6">
            {body}
          </div>
        );
      })}
    </div>
  );
}
