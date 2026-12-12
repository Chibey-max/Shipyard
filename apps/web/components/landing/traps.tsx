import { ruleById, type RuleId } from "@shipyard-me/doctor";
import { ExternalIcon } from "@/components/icons";

/** The six traps, in the brief's words; cause, fix and source come from Doctor's own rules. */
const TRAPS: { id: RuleId; name: string }[] = [
  { id: "DECIMALS", name: "8 decimals, not 18" },
  { id: "CRATE_NAMES", name: "Crate names that do not exist" },
  { id: "MAINNET_PORT", name: "Mainnet on an unusual port" },
  { id: "SOLIDITY_ME_ID", name: "Solidity cannot read ME ID" },
  { id: "NO_TEST_ME_ID", name: "No ME ID on your test wallet" },
  { id: "KEY_PATH", name: "The wrong key path" },
];

const host = (u: string) => {
  const url = new URL(u);
  return url.hostname === "github.com" ? url.pathname.split("/").slice(1, 3).join("/") : url.hostname;
};

export function Traps() {
  return (
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {TRAPS.map((t, i) => {
        const r = ruleById(t.id);
        return (
          <li key={t.id} className="trap" tabIndex={0} aria-label={`${t.name}. Focus to see Shipyard's fix.`}>
            <div className="trap-inner">
              <div className="trap-face">
                <div className="flex items-center justify-between">
                  <span className="chip h-6 border-accent/45 px-2 text-[11px] text-accent-text">{r.id}</span>
                  <span className="font-mono text-[11px] text-muted">{String(i + 1).padStart(2, "0")} / 06</span>
                </div>
                <h3 className="mt-5 text-[21px] font-semibold leading-tight tracking-[-0.02em]">{t.name}</h3>
                <p className="mt-2.5 line-clamp-4 text-[14.5px] leading-relaxed text-muted">{r.cause}</p>
                <p className="trap-hint mt-auto pt-4 font-mono text-[11.5px] text-muted">
                  <span aria-hidden>↻ </span>See the fix
                </p>
              </div>
              <div className="trap-face trap-back">
                <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-success-text">
                  <span className="dot size-1.5" />
                  Shipyard&apos;s fix
                </p>
                <p className="mt-4 text-[16px] leading-relaxed">{r.fix[0]}</p>
                {r.fix[1] && <p className="mt-2 text-[14px] leading-relaxed text-muted">{r.fix[1]}</p>}
                <a href={r.sources[0]} target="_blank" rel="noreferrer" className="link mt-auto inline-flex items-center gap-1.5 pt-4 font-mono text-[12px] text-muted hover:text-text">
                  Source: {host(r.sources[0])}
                  <ExternalIcon className="size-3.5" />
                </a>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
