import type { Metadata } from "next";
import { Suspense } from "react";
import { RULES, SOURCES } from "@shipyard-me/doctor";
import { DoctorTool, type Example } from "@/components/doctor/doctor-tool";
import { Skeleton } from "@/components/shipyard/skeletons";
import { SourceCard } from "@/components/shipyard/source-card";
import { doctorScore } from "@/lib/doctor-score";
import { sourceParts } from "@/lib/sources";
import cases from "../../../../packages/doctor/test/cases.json";

export const metadata: Metadata = {
  title: "Doctor | Shipyard",
  description: "Paste any ME error and get the cause, the fix and the sources behind it.",
};

const list = (cases as { cases: { id: number; expect: string; error: string }[] }).cases;
const byId = (id: number) => list.find((c) => c.id === id)!.error;

/** Real errors from Doctor's test set, one per kind of answer. */
const EXAMPLES: Example[] = [
  { label: "Mainnet port 1317", rule: "MAINNET_PORT", error: byId(20) },
  { label: "18 decimals, not 8", rule: "DECIMALS", error: byId(18) },
  { label: "No ME ID (code 111)", rule: "DID_NOT_FOUND", error: byId(4) },
  { label: "Solidity reads ME ID", rule: "SOLIDITY_ME_ID", error: byId(27) },
  { label: "Not an ME trap", rule: "unknown", error: byId(29) },
];

export default function DoctorPage() {
  const score = doctorScore();
  const sources = Object.values(SOURCES);
  return (
    <div className="container-x pb-10 pt-32 sm:pt-36">
      <div className="max-w-[760px]">
        <p className="eyebrow">
          <span className="eyebrow-index">Doctor</span>
          <span className="eyebrow-rule" />
          The inspector on the dock
        </p>
        <h1 className="page-title mt-5">Paste any ME error.</h1>
        <p className="mt-4 max-w-[58ch] text-[16.5px] leading-relaxed text-muted">
          Doctor gives you the cause, the fix and the source it comes from. It runs the same engine as <code className="ident">shipyard doctor</code> and the MCP doctor tool, and when it does not know, it says so.
        </p>
      </div>

      <div className="mt-10">
        <Suspense fallback={<Skeleton className="h-[460px] w-full rounded-[3px]" />}>
          <DoctorTool examples={EXAMPLES} />
        </Suspense>
      </div>

      <section aria-labelledby="knows-title" className="sheet mt-24 pt-16">
        <p className="eyebrow">
          <span className="eyebrow-index">01</span>
          <span className="eyebrow-rule" />
          How Doctor knows ME
        </p>
        <h2 id="knows-title" className="mt-4 max-w-[640px] text-[clamp(28px,3.2vw,40px)] font-semibold leading-[1.05] tracking-[-0.03em]">
          Every answer points at the file it came from.
        </h2>
        <div className="mt-10 grid gap-3 md:grid-cols-3">
          <div className="card p-5">
            <p className="mono-label">Test set</p>
            <p className="mt-4 text-[32px] font-semibold tracking-[-0.03em]">
              {score.correct} of {score.total}
            </p>
            <p className="mt-1 text-[14px] leading-relaxed text-muted">real ME errors handled right, scored when this page was built.</p>
          </div>
          <div className="card p-5">
            <p className="mono-label">Rules</p>
            <p className="mt-4 text-[32px] font-semibold tracking-[-0.03em]">{score.rules}</p>
            <p className="mt-1 text-[14px] leading-relaxed text-muted">known ME traps, each with a cause, a fix and a source. These answer instantly.</p>
          </div>
          <div className="card p-5">
            <p className="mono-label">Search</p>
            <p className="mt-4 text-[20px] font-semibold leading-tight tracking-[-0.02em]">ME&apos;s own code and docs</p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">me-hub, ME&apos;s ethermint fork, me-docs, the JS and Python SDKs and openroll. Search across them switches on with the Doctor API.</p>
          </div>
        </div>
        <ul className="mt-6 flex flex-wrap gap-2" aria-label="Doctor's rules">
          {RULES.map((r) => (
            <li key={r.id} className="chip h-7 px-2.5 text-[11.5px]" title={r.title}>
              {r.id}
            </li>
          ))}
        </ul>
        <h3 className="mono-label mt-10">Sources the rules cite</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {sources.map((u) => {
            const s = sourceParts(u);
            return <SourceCard key={u} repo={s.repo} path={s.path} href={u} />;
          })}
        </div>
      </section>
    </div>
  );
}
