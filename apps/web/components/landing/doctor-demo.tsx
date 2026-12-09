import Link from "next/link";
import { diagnoseError } from "@shipyard-me/doctor";
import { ArrowIcon, CheckIcon } from "@/components/icons";
import { SourceCard } from "@/components/shipyard/source-card";
import { sourceParts as source } from "@/lib/sources";
import { Reveal } from "./reveal";

/** A real error captured on Dec 7 from ME mainnet's port 1317 (Doctor test set, case 20). */
const ERROR = `GET http://118.175.0.247:1317/cosmos/bank/v1beta1/balances/me1penezqay9fp9fl2y2we02za79jvz97lynscn6y
-> {"code":3,"message":"invalid address: invalid Bech32 prefix; expected gc, got me","details":[]}`;

/** Doctor in action: the error pastes itself in, then Doctor's real answer for it appears. */
export function DoctorDemo() {
  const d = diagnoseError(ERROR);
  return (
    <Reveal className="doctor grid gap-3 lg:grid-cols-2" threshold={0.3}>
      <div className="doctor-error flex flex-col overflow-hidden rounded-[3px] border border-line bg-[var(--term-bg)] text-[var(--term-text)]">
        <div className="flex h-11 items-center gap-2 border-b border-white/10 px-4 font-mono text-[11.5px] text-white/55">
          <span className="size-2 rounded-full bg-white/20" />
          <span className="size-2 rounded-full bg-white/20" />
          <span className="size-2 rounded-full bg-white/20" />
          <span className="ml-2">Paste an error</span>
        </div>
        <pre className="doctor-paste flex-1 overflow-x-auto whitespace-pre-wrap break-all p-5 font-mono text-[13px] leading-[1.75]">
          {ERROR.split("\n").map((l, i) => (
            <span key={i} className="block" style={{ "--i": i } as React.CSSProperties}>
              {l}
            </span>
          ))}
        </pre>
        <p className="border-t border-white/10 px-5 py-3 font-mono text-[11.5px] text-white/55">Captured on ME mainnet, Dec 7 2026</p>
      </div>

      <div className="doctor-answer rounded-[3px] border border-line bg-surface p-5 sm:p-6">
        {d.known ? (
          <>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="chip h-7 border-accent/50 px-2.5 text-[11.5px] text-accent-text">{d.rule}</span>
              <span className="font-mono text-[11.5px] text-muted">matched by rule, no guessing</span>
            </div>
            <h3 className="mt-4 text-[22px] font-semibold tracking-[-0.02em]">{d.title}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">{d.cause}</p>
            <ul className="mt-5 grid gap-2">
              {d.fix?.map((f) => (
                <li key={f} className="flex gap-2.5 text-[15px] leading-relaxed">
                  <CheckIcon className="mt-1 size-4 flex-none text-success-text" />
                  {f}
                </li>
              ))}
            </ul>
            <div className="mt-6 grid gap-2">
              {d.sources?.slice(0, 2).map((u) => {
                const s = source(u);
                return <SourceCard key={u} repo={s.repo} path={s.path} href={u} />;
              })}
            </div>
          </>
        ) : (
          <p className="text-muted">Doctor does not know this one, so it says so instead of guessing.</p>
        )}
        <Link href="/doctor" className="link mt-6 inline-flex items-center gap-1.5 text-[14px] font-medium">
          Ask Doctor about your error
          <ArrowIcon className="size-4" />
        </Link>
      </div>
    </Reveal>
  );
}
