"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { CheckIcon, ExternalIcon } from "@/components/icons";
import { SourceCard } from "@/components/shipyard/source-card";
import { Skeleton } from "@/components/shipyard/skeletons";
import { TerminalBlock } from "@/components/shipyard/terminal-block";
import { toast } from "@/components/shipyard/toasts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { DiagnoseRequest, DiagnoseResponse, Fact, Step } from "@/lib/diagnose";
import { sourceParts } from "@/lib/sources";
import { cn } from "@/lib/utils";

export type Example = { label: string; rule: string; error: string };
type Mode = DiagnoseRequest["mode"];

/** Doctor: an error, a transaction hash or code goes in on the left; the answer comes out on the right. */
export function DoctorTool({ examples }: { examples: Example[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const ids = useId();
  const [mode, setMode] = useState<Mode>("error");
  const [error, setError] = useState(params.get("q") ?? "");
  const [tx, setTx] = useState(params.get("tx") ?? "");
  const [code, setCode] = useState("");
  const [answer, setAnswer] = useState<DiagnoseResponse | null>(null);
  const [working, setWorking] = useState(false);
  const answerRef = useRef<HTMLDivElement>(null);

  const run = useCallback(async (req: DiagnoseRequest) => {
    setWorking(true);
    setAnswer(null);
    if (window.matchMedia("(max-width: 63.99rem)").matches) answerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    try {
      const r = await fetch("/api/diagnose", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(req) });
      setAnswer((await r.json()) as DiagnoseResponse);
    } catch {
      setAnswer({ state: "invalid", message: "Doctor did not answer. Check your connection and try again." });
    } finally {
      setWorking(false);
    }
  }, []);

  // ?q=<error> or ?tx=<hash> opens with that question answered, as the CLI's "Stuck?" line links here.
  useEffect(() => {
    const q = params.get("q");
    const t = params.get("tx");
    if (t) {
      setMode("tx");
      run({ mode: "tx", tx: t });
    } else if (q) run({ mode: "error", error: q });
    // run once on load
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run({ mode, error: mode === "tx" ? undefined : error, tx: mode === "tx" ? tx : undefined, code: mode === "code" ? code : undefined });
  };

  const pick = (ex: Example) => {
    setMode("error");
    setError(ex.error);
    run({ mode: "error", error: ex.error });
  };

  const disabled = working || (mode === "tx" ? !tx.trim() : mode === "code" ? !code.trim() && !error.trim() : !error.trim());

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-6">
      <form onSubmit={submit} className="card flex flex-col p-4 sm:p-5">
        <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)}>
          <TabsList aria-label="What to diagnose">
            <TabsTrigger value="error">Error message</TabsTrigger>
            <TabsTrigger value="tx">Transaction hash</TabsTrigger>
            <TabsTrigger value="code">Code + error</TabsTrigger>
          </TabsList>
          <TabsContent value="error" className="mt-4">
            <label htmlFor={`${ids}-err`} className="sr-only">
              Error message
            </label>
            <textarea id={`${ids}-err`} value={error} onChange={(e) => setError(e.target.value)} rows={8} placeholder="Paste the error, the whole thing. Doctor reads it all." className="doctor-field" spellCheck={false} />
          </TabsContent>
          <TabsContent value="tx" className="mt-4">
            <label htmlFor={`${ids}-tx`} className="sr-only">
              Transaction hash
            </label>
            <input id={`${ids}-tx`} value={tx} onChange={(e) => setTx(e.target.value)} placeholder="A 64-character ME testnet transaction hash" className="doctor-field h-12" spellCheck={false} autoComplete="off" />
            <p className="mt-2.5 text-[13.5px] text-muted">Doctor reads the transaction from ME testnet and explains why it failed.</p>
          </TabsContent>
          <TabsContent value="code" className="mt-4 grid gap-3">
            <label htmlFor={`${ids}-code`} className="sr-only">
              Code
            </label>
            <textarea id={`${ids}-code`} value={code} onChange={(e) => setCode(e.target.value)} rows={7} placeholder="Paste the code: a contract, Cargo.toml, or the script that failed" className="doctor-field" spellCheck={false} />
            <label htmlFor={`${ids}-err2`} className="sr-only">
              Error message
            </label>
            <textarea id={`${ids}-err2`} value={error} onChange={(e) => setError(e.target.value)} rows={3} placeholder="And the error it gave, if any" className="doctor-field" spellCheck={false} />
          </TabsContent>
        </Tabs>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-primary" disabled={disabled}>
            {working ? "Diagnosing" : "Diagnose"}
          </button>
          <span className="text-[13px] text-muted">Rules answer instantly. Nothing you paste is stored.</span>
        </div>

        <div className="mt-6 border-t border-line pt-4">
          <p className="mono-label">Try a real ME error</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {examples.map((ex) => (
              <li key={ex.label}>
                <button type="button" onClick={() => pick(ex)} className="doctor-chip" disabled={working}>
                  {ex.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </form>

      <div ref={answerRef} className="scroll-mt-28" aria-live="polite">
        <Answer answer={answer} working={working} onNo={() => setMode("code")} onRetry={() => router.refresh()} />
      </div>
    </div>
  );
}

function StepList({ steps }: { steps: Step[] }) {
  return (
    <ol className="grid gap-1.5">
      {steps.map((s) => (
        <li key={s.label} className="flex items-center gap-2.5 font-mono text-[12px]">
          <span className={cn("grid size-4 place-items-center rounded-full border", s.status === "done" ? "border-success/60 text-success-text" : s.status === "failed" ? "border-warning/60 text-warning-text" : "border-line-strong text-muted")}>
            {s.status === "done" ? <CheckIcon className="size-2.5" strokeWidth={3} /> : <span className="size-1 rounded-full bg-current" />}
          </span>
          <span className={s.status === "skipped" ? "text-muted" : "text-text"}>{s.label}</span>
          {s.note && <span className="text-muted">· {s.note}</span>}
        </li>
      ))}
    </ol>
  );
}

function Facts({ facts }: { facts: Fact[] }) {
  if (!facts.length) return null;
  return (
    <div className="mt-6">
      <p className="mono-label">Chain facts used</p>
      <dl className="mt-2.5 flex flex-wrap gap-2">
        {facts.map((f) => (
          <div key={f.label} className="flex items-center gap-2 rounded-full border border-line px-3 py-1.5 font-mono text-[12px]">
            <dt className="text-muted">{f.label}</dt>
            <dd>{f.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const shellQuote = (s: string) => `"${s.replace(/\s+/g, " ").slice(0, 90).replace(/"/g, "'")}${s.length > 90 ? "..." : ""}"`;

function Answer({ answer, working, onNo, onRetry }: { answer: DiagnoseResponse | null; working: boolean; onNo: () => void; onRetry: () => void }) {
  const [voted, setVoted] = useState<"yes" | "no" | null>(null);
  useEffect(() => setVoted(null), [answer]);

  if (working)
    return (
      <div className="card p-5 sm:p-6" aria-busy>
        <p className="mono-label">Doctor is working</p>
        <ol className="mt-4 grid gap-2 font-mono text-[12.5px] text-muted">
          {["Checking the rules", "Reading ME testnet", "Writing the answer"].map((s, i) => (
            <li key={s} className="doctor-working flex items-center gap-2.5" style={{ "--i": i } as React.CSSProperties}>
              <span className="dot size-1.5 text-accent" data-ping="" />
              {s}
            </li>
          ))}
        </ol>
        <Skeleton className="mt-6 h-7 w-[60%]" />
        <Skeleton className="mt-3 h-4 w-[90%]" />
        <Skeleton className="mt-2 h-4 w-[75%]" />
        <Skeleton className="mt-6 h-16 w-full rounded-[3px]" />
      </div>
    );

  if (!answer)
    return (
      <div className="card flex h-full min-h-[320px] flex-col justify-center border-dashed p-6 text-center sm:p-8">
        <p className="mono-label">The answer appears here</p>
        <p className="mx-auto mt-3 max-w-[38ch] text-[15px] leading-relaxed text-muted">Paste an error on the left and press Diagnose, or try one of the real ME errors under the box.</p>
      </div>
    );

  if (answer.state === "busy")
    return <Notice tone="warning" title="Doctor is busy, try again in a minute." body="The free AI limit for this minute is used up. Rule answers still work right away." action={<button className="btn btn-quiet" onClick={onRetry}>Try again</button>} />;
  if (answer.state === "invalid") return <Notice tone="error" title="Doctor could not read that." body={answer.message} />;
  if (answer.state === "tx_not_found") return <Notice tone="warning" title="Transaction not found on ME testnet." body={`No transaction ${answer.input.slice(0, 10)}...${answer.input.slice(-6)} on mechain_400-1. Check that it is a testnet hash: mainnet and EVM 0x hashes are not searched here.`} />;
  if (answer.state === "tx_ok")
    return (
      <div className="card p-5 sm:p-6">
        <p className="flex items-center gap-2 font-mono text-[11.5px] uppercase tracking-[0.14em] text-success-text">
          <span className="dot size-1.5" />
          Nothing to fix
        </p>
        <h3 className="mt-3 text-[24px] font-semibold tracking-[-0.02em]">This transaction succeeded.</h3>
        <Facts facts={answer.facts} />
        <a href={answer.explorer} target="_blank" rel="noreferrer" className="link mt-6 inline-flex items-center gap-1.5 text-[14px] font-medium">
          Open in the explorer
          <ExternalIcon className="size-3.5" />
        </a>
      </div>
    );

  if (answer.state === "unknown")
    return (
      <div className="card p-5 sm:p-6">
        <p className="flex items-center gap-2 font-mono text-[11.5px] uppercase tracking-[0.14em] text-muted">
          <span className="dot size-1.5" />
          Not sure
        </p>
        <h3 className="mt-3 text-[24px] font-semibold tracking-[-0.02em]">Doctor does not know this one.</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">None of its rules match, and it does not guess. Here is what it did check:</p>
        <div className="mt-4">
          <StepList steps={answer.steps} />
        </div>
        <Facts facts={answer.facts} />
        <p className="mt-6 text-[14.5px] leading-relaxed text-muted">If this happened in a contract, paste the code with the error under &quot;Code + error&quot;: some traps only show in the code.</p>
      </div>
    );

  const d = answer.diagnosis;
  return (
    <article className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="chip h-7 border-accent/50 px-2.5 text-[11.5px] text-accent-text">Rule: {d.rule}</span>
        <span className="font-mono text-[11.5px] text-muted">answered by rule, no AI needed</span>
      </div>
      <h3 className="mt-4 text-[24px] font-semibold tracking-[-0.02em]">{d.title}</h3>

      <p className="mono-label mt-5">Cause</p>
      <p className="mt-1.5 text-[15.5px] leading-relaxed">{d.cause}</p>

      <p className="mono-label mt-5">Fix</p>
      <ol className="mt-2 grid gap-2">
        {d.fix.map((f, i) => (
          <li key={f} className="flex gap-3 text-[15px] leading-relaxed">
            <span className="mt-0.5 grid size-5 flex-none place-items-center rounded-full border border-accent/50 font-mono text-[11px] text-accent-text">{i + 1}</span>
            {f}
          </li>
        ))}
      </ol>

      {d.evidence[0] && (
        <p className="mt-4 break-all rounded-[3px] border border-line bg-bg/40 px-3 py-2 font-mono text-[12px] text-muted">
          <span className="text-text">Matched: </span>
          {d.evidence[0].file && `${d.evidence[0].file}${d.evidence[0].line ? `:${d.evidence[0].line}` : ""}  `}
          {d.evidence[0].text}
        </p>
      )}

      <p className="mono-label mt-6">Sources</p>
      <div className="mt-2.5 grid gap-2">
        {d.sources.map((u) => {
          const s = sourceParts(u);
          return <SourceCard key={u} repo={s.repo} path={s.path} href={u} />;
        })}
      </div>

      <Facts facts={answer.facts} />
      {d.also.length > 0 && <p className="mt-4 font-mono text-[12px] text-muted">Also matched: {d.also.join(", ")}</p>}

      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <span className="text-[14px] font-medium">Did this fix it?</span>
        {voted ? (
          <span className="text-[14px] text-muted">{voted === "yes" ? "Good. Ship it." : "Thanks. Try Code + error with the code that failed."}</span>
        ) : (
          <>
            <button
              type="button"
              className="btn btn-sm btn-quiet"
              onClick={() => {
                setVoted("yes");
                toast.success("Glad it helped.");
              }}
            >
              Yes
            </button>
            <button
              type="button"
              className="btn btn-sm btn-quiet"
              onClick={() => {
                setVoted("no");
                onNo();
              }}
            >
              No
            </button>
          </>
        )}
      </div>

      <TerminalBlock className="mt-5" title="~" autoplay={false} lines={[{ cmd: `shipyard doctor ${shellQuote(answer.input)}` }]} />
    </article>
  );
}

function Notice({ tone, title, body, action }: { tone: "warning" | "error"; title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="card p-5 sm:p-6" role="alert">
      <p className={cn("flex items-center gap-2 font-mono text-[11.5px] uppercase tracking-[0.14em]", tone === "warning" ? "text-warning-text" : "text-error-text")}>
        <span className="dot size-1.5" />
        {tone === "warning" ? "Heads up" : "Error"}
      </p>
      <h3 className="mt-3 text-[22px] font-semibold tracking-[-0.02em]">{title}</h3>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
