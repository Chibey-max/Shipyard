"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowIcon, ExternalIcon } from "@/components/icons";
import { AddressChip } from "@/components/shipyard/address-chip";
import { Certificate } from "@/components/shipyard/certificate";
import { CopyButton } from "@/components/shipyard/copy-button";
import { LevelBadge } from "@/components/shipyard/level-badge";
import { SignerTrio, type SignerState } from "@/components/shipyard/signer-trio";
import { StepCard, type StepState } from "@/components/shipyard/step-card";
import { toast } from "@/components/shipyard/toasts";
import { WalletPicker, type WalletId } from "@/components/shipyard/wallet-picker";
import { isMe1, shorten, TESTNET, toEvm } from "@/lib/me";
import { cn } from "@/lib/utils";
import {
  agreement,
  attestOne,
  challenge,
  connectKeplr,
  connectMetaMask,
  health,
  lookup,
  REASONS,
  relay,
  session,
  signKeplr,
  signMetaMask,
  SIGNERS,
  switchToMe,
  THRESHOLD,
  txLink,
  VerifyError,
  type AttestRequest,
  type Challenge,
  type Lookup,
  type Proof,
  type SignerAnswer,
  type SignerHealth,
} from "@/lib/verify";
import { stage, type SealState } from "@/lib/deck/registry-stage";
import { DevPanel, type DevState } from "./dev-panel";
import { Qr } from "./qr";

export type VerifyProps = { app: string | null; min: number; returnTo: string | null };

type Problem = { step: number; code: string; title: string; body: string; retry?: () => void; retryLabel?: string };
type Done = { txHash: string; href: string | null; issuedAt: number; expiresAt: number; level: number; agreed: number };

const WALLET_NAME: Record<WalletId, string> = { metamask: "MetaMask", keplr: "Keplr", mepass: "ME Pass" };
const STEPS = ["Connect your wallet", "Find your ME ID", "Prove it's your wallet", "Signers check", "Recorded on ME testnet", "Done"];
const iso = (s: number) => new Date(s * 1000).toISOString();
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Verify (WEB-03): one card that moves through six steps, with a developer view that fills as they complete. */
export function VerifyFlow({ app, min, returnTo }: VerifyProps) {
  const [view, setView] = useState<"user" | "dev">("user");
  const [step, setStep] = useState(1);
  const [wallet, setWallet] = useState<WalletId | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [wrongChain, setWrongChain] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [found, setFound] = useState<Lookup | null>(null);
  const [subject, setSubject] = useState<string | null>(null);
  const [renewing, setRenewing] = useState(false);
  const [chal, setChal] = useState<Challenge | null>(null);
  const [req, setReq] = useState<AttestRequest | null>(null);
  const [signers, setSigners] = useState<SignerState[]>(SIGNERS.map(() => "idle"));
  const [answers, setAnswers] = useState<SignerAnswer[]>([]);
  const [done, setDone] = useState<Done | null>(null);
  const [up, setUp] = useState<SignerHealth[] | null>(null);
  const sessionRef = useRef<{ nonce: string; issuedAt: number } | null>(null);
  const gen = useRef(0);

  // the signers' health: the "signer service down" state shows before anyone signs anything
  useEffect(() => {
    let live = true;
    health().then((h) => live && setUp(h));
    return () => {
      live = false;
    };
  }, []);
  const upCount = up?.filter((s) => s.up).length ?? null;
  const signersDown = upCount !== null && upCount < THRESHOLD;

  const fail = useCallback((p: Problem) => {
    setBusy(null);
    setProblem(p);
    setStep(p.step);
  }, []);
  const reason = (code: string, stepN: number, extra?: Partial<Problem>): Problem => {
    const r = REASONS[code] ?? { title: "Something went wrong.", body: "Try again in a minute." };
    return { step: stepN, code, title: r.title, body: r.body, ...extra };
  };

  const reset = () => {
    gen.current++;
    setStep(1);
    setWallet(null);
    setAddress(null);
    setWrongChain(false);
    setBusy(null);
    setProblem(null);
    setFound(null);
    setSubject(null);
    setRenewing(false);
    setChal(null);
    setReq(null);
    setSigners(SIGNERS.map(() => "idle"));
    setAnswers([]);
    setDone(null);
    stage.reset();
  };

  /* ---- 1. connect ---- */
  const connect = async (id: WalletId) => {
    setWallet(id);
    setProblem(null);
    if (id === "mepass") return; // ME Pass is a phone app: the address is typed or pasted below
    setBusy(`Waiting for ${WALLET_NAME[id]}`);
    try {
      if (id === "metamask") {
        const r = await connectMetaMask();
        if (!r.chainOk) {
          setWrongChain(true);
          setAddress(r.address);
          setBusy(null);
          return;
        }
        setAddress(r.address);
        await find(r.address);
      } else {
        const r = await connectKeplr();
        setAddress(r.address);
        await find(r.address);
      }
    } catch (e) {
      const code = e instanceof VerifyError ? e.code : "WALLET";
      fail({ step: 1, code, title: code === "REJECTED" ? "The wallet request was cancelled." : "The wallet did not connect.", body: e instanceof Error ? e.message : String(e), retry: () => connect(id), retryLabel: "Try again" });
    }
  };
  const addNetwork = async () => {
    setBusy("Waiting for MetaMask");
    try {
      await switchToMe();
      const r = await connectMetaMask();
      if (!r.chainOk) throw new VerifyError("WRONG_CHAIN", "MetaMask is still on another network.");
      setWrongChain(false);
      setAddress(r.address);
      await find(r.address);
    } catch (e) {
      setBusy(null);
      toast.warning(e instanceof Error ? e.message : "MetaMask did not switch networks.");
    }
  };

  /* ---- 2. find the ME ID ---- */
  const find = async (addr: string) => {
    const my = ++gen.current;
    setStep(2);
    setProblem(null);
    setBusy("Reading ME Hub");
    const slow = setTimeout(() => toast.warning("The ME testnet is slow right now.", { detail: "Still reading ME Hub. This can take up to half a minute." }), 9000);
    try {
      const f = await lookup(addr);
      if (my !== gen.current) return;
      setFound(f);
      setBusy(null);
      if (!f.meId) return fail(reason("NO_ME_ID", 2));
      if (f.meId.status !== "active") return fail(reason("INACTIVE", 2));
      if (f.meId.level < min) return fail(reason("LEVEL_TOO_LOW", 2, { body: `This ME ID is level ${f.meId.level}${app ? `, and ${app} asks for level ${min}` : `; level ${min} was asked for`}. Raise the level in ME Pass, then verify again.` }));
      // the 0x address apps will see: the wallet itself for MetaMask. For me1 wallets, the linked sub-account when there
      // is one: ME links sub-accounts only to Cosmos-key main accounts, whose 0x form can never send an EVM transaction.
      setSubject(isMe1(addr) ? toEvm(f.sub ?? f.main) : addr);
    } catch (e) {
      if (my !== gen.current) return;
      fail({ ...reason("HUB_ERROR", 2), body: e instanceof Error ? e.message : String(e), retry: () => find(addr), retryLabel: "Read again" });
    } finally {
      clearTimeout(slow);
    }
  };

  const existing = found && subject ? found.proofs[subject] : null;
  const now = Math.floor(Date.now() / 1000);
  const hasProof = !!existing?.record && !existing.revokedAt;
  const proofValid = hasProof && existing!.record!.expiresAt > now && existing!.record!.kycLevel >= min;
  const proofExpired = hasProof && existing!.record!.expiresAt <= now;

  /* ---- 3. prove ownership ---- */
  const prove = async () => {
    if (!address || !wallet || !found || !subject) return;
    if (signersDown) return fail(reason("SIGNERS_DOWN", 3, { retry: () => health().then(setUp), retryLabel: "Check the signers again" }));
    const my = ++gen.current;
    setStep(3);
    setProblem(null);
    setBusy("Asking the signers for a one-time message");
    try {
      const s = session();
      sessionRef.current = s;
      const c = await challenge(address, s.nonce, s.issuedAt);
      if (my !== gen.current) return;
      setChal(c);
      const base = { address, subject: isMe1(address) ? subject : undefined, main: found.main !== found.me1 ? found.main : undefined, minLevel: min, nonce: s.nonce, issuedAt: s.issuedAt };
      if (wallet === "mepass") {
        setBusy(null);
        setReq({ ...base, proof: { type: "transfer" } });
        toast.info("Waiting for your ME Pass transfer.", { detail: "Send it with the code in the memo. This page watches for it." });
        return; // the transfer watcher below takes it from here
      }
      setBusy(`Sign in ${WALLET_NAME[wallet]}. It is free and moves no MEC.`);
      const proof: Proof = wallet === "metamask" ? await signMetaMask(address, c.message) : await signKeplr(address, c.message);
      if (my !== gen.current) return;
      const r = { ...base, proof };
      setReq(r);
      await check(r);
    } catch (e) {
      if (my !== gen.current) return;
      const code = e instanceof VerifyError ? e.code : "WALLET";
      if (code === "REJECTED") toast.error("Signature rejected. Nothing was sent.");
      fail(code === "REJECTED" ? { step: 3, code, title: "Signature rejected. Nothing was sent.", body: "No message was signed and nothing left your wallet. Sign again when you are ready.", retry: prove, retryLabel: "Sign again" } : code === "SIGNERS_DOWN" ? reason(code, 3, { retry: prove, retryLabel: "Try again" }) : { step: 3, code, title: "The wallet did not sign.", body: e instanceof Error ? e.message : String(e), retry: prove, retryLabel: "Try again" });
    }
  };

  /* ---- 4. the signers check ---- */
  const check = async (r: AttestRequest, quiet = false): Promise<"agreed" | "waiting" | "failed"> => {
    const my = gen.current;
    if (!quiet) {
      setStep(4);
      setBusy("The signers are reading ME Hub");
      setSigners(SIGNERS.map(() => "checking"));
    }
    const got: SignerAnswer[] = [];
    await Promise.all(
      SIGNERS.map(async (s, i) => {
        const a = await attestOne(s, r);
        got.push(a);
        if (my !== gen.current) return;
        if (quiet && !a.ok && a.code === "TRANSFER_NOT_SEEN") return;
        setSigners((prev) => prev.map((x, j) => (j === i ? (a.ok ? "agreed" : a.code === "UNREACHABLE" ? "offline" : "refused") : x)));
      }),
    );
    if (my !== gen.current) return "failed";
    const ordered = SIGNERS.map((s) => got.find((a) => a.url === s.url)!);
    setAnswers(ordered);
    const agreed = agreement(ordered);
    if (agreed) {
      setStep(5);
      await record(agreed.attestation, agreed.signatures, agreed.signers.length);
      return "agreed";
    }
    const refusals = ordered.filter((a): a is SignerAnswer & { ok: false } => !a.ok);
    if (quiet && refusals.every((a) => a.code === "TRANSFER_NOT_SEEN" || a.code === "UNREACHABLE" || a.code === "HUB_ERROR") && refusals.some((a) => a.code === "TRANSFER_NOT_SEEN")) {
      const expired = refusals.some((a) => a.code === "TRANSFER_NOT_SEEN" && a.extra?.expired === true);
      if (!expired) return "waiting";
    }
    const first = refusals.find((a) => a.code !== "UNREACHABLE");
    fail(first ? reason(first.code, quiet ? 3 : 4, { retry: () => reset(), retryLabel: "Start again" }) : reason("SIGNERS_DOWN", 4, { retry: () => check(r), retryLabel: "Ask the signers again" }));
    return "failed";
  };

  // ME Pass: ask the signers every 8 seconds whether the transfer has arrived, until it does or the code runs out
  useEffect(() => {
    if (wallet !== "mepass" || step !== 3 || !req || problem) return;
    let stop = false;
    let t: ReturnType<typeof setTimeout>;
    const tick = async () => {
      setSigners(SIGNERS.map(() => "checking"));
      const r = await check(req, true);
      if (stop || r !== "waiting") return;
      setSigners(SIGNERS.map(() => "idle"));
      t = setTimeout(tick, 8000);
    };
    t = setTimeout(tick, 6000);
    return () => {
      stop = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallet, step, req, problem]);

  /* ---- 5. recorded ---- */
  const record = async (attestation: Parameters<typeof relay>[0], signatures: string[], agreedN: number) => {
    setBusy("The relayer is writing the proof to MeIdRegistry");
    try {
      const r = await relay(attestation, signatures);
      setBusy("Waiting for the explorer link");
      const link = await txLink(r.txHash);
      setDone({ txHash: r.txHash, href: link.href, issuedAt: attestation.issuedAt, expiresAt: attestation.expiresAt, level: attestation.kycLevel, agreed: agreedN });
      setBusy(null);
      setStep(6);
      toast.success("Proof recorded on ME testnet.", link.href ? { action: { label: "Open in the explorer", href: link.href } } : {});
    } catch (e) {
      fail({ step: 5, code: e instanceof VerifyError ? e.code : "RELAY_FAILED", title: "The proof was signed but not recorded.", body: `${e instanceof Error ? e.message : String(e)} Your signatures are still good for a few minutes.`, retry: () => record(attestation, signatures, agreedN), retryLabel: "Record it again" });
    }
  };

  const stateOf = (n: number): StepState => (problem?.step === n ? "error" : n < step || (n === 6 && done) ? "done" : n === step ? "active" : "waiting");

  const dev: DevState = useMemo(
    () => ({ address, subject, wallet, chal, req, answers, done, min }),
    [address, subject, wallet, chal, req, answers, done, min],
  );

  /* ---- the room follows the flow ---- */
  const already = proofValid && !renewing && step === 2;
  const shortWho = subject ?? address;
  useEffect(() => {
    stage.step((already ? 6 : step) - 1);
  }, [step, already]);
  useEffect(() => {
    document.documentElement.classList.toggle("vr-dev", view === "dev");
  }, [view]);
  useEffect(() => {
    const until = done ? day.format(new Date(done.expiresAt * 1000)) : hasProof ? day.format(new Date(existing!.record!.expiresAt * 1000)) : undefined;
    if (found?.meId && shortWho) stage.ledger({ who: shorten(shortWho, 6, 4), level: found.meId.level, seals: done ? done.agreed : already ? 2 : 0, until }, true);
    else stage.ledger(null, false);
    stage.cert({ who: shortWho ? shorten(shortWho, 8, 6) : "awaiting a wallet", level: found?.meId?.level ?? 0, app: app ?? "any Solidity app", until: until ?? "set when recorded", stamped: done ? undefined : already });
    stage.glow(!!done || already);
  }, [found, shortWho, done, already, hasProof, existing, app]);
  useEffect(() => {
    const map: Record<SignerState, SealState> = { idle: "idle", skipped: "idle", checking: "ask", agreed: "ok", refused: "bad", offline: "bad" };
    signers.forEach((s, i) => stage.seal(i, already ? (i < 2 ? "ok" : "idle") : map[s]));
  }, [signers, already]);
  useEffect(() => {
    if (done) stage.stamp();
  }, [done]);

  const descriptions: Record<number, string> = {
    1: address && wallet ? `${WALLET_NAME[wallet]} · ${shorten(address, 8, 6)}` : "MetaMask, Keplr or ME Pass.",
    2: found?.meId ? `Level ${found.meId.level}, ${found.meId.status} on ME Hub` : "Shipyard reads your ME ID from ME Hub.",
    3: wallet === "mepass" ? "Send a tiny testnet transfer with a one-time code." : "Sign a message. It is free and moves no MEC.",
    4: "Three signers read ME Hub on their own. Two must agree.",
    5: "Shipyard pays for this transaction, so you need no MEC.",
    6: "Your certificate, ready for any app that asks.",
  };

  return (
    <div className={cn("vr-wrap", view === "dev" && "is-dev")}>
      <header className="vr-head">
        <p className="dd-eyebrow">
          <span className="dd-num" aria-hidden>
            一
          </span>
          <span className="dd-lbl">
            <span className="dd-n">Verify</span>The harbour light
          </span>
        </p>
        <h1 className="dd-title">Prove a real person holds this wallet.</h1>
      </header>

      <div className="vr-flow min-w-0">
        {app && (
          <div className="vr-request">
            <span className="mono-label">Request</span>
            <p>
              <b>{app}</b> asks you to verify at Level {min}
            </p>
          </div>
        )}
        {signersDown && step < 4 && (
          <div role="alert" className="mb-3 rounded-[3px] border border-error/50 bg-surface px-4 py-3 text-[14px]">
            <p className="font-medium text-error-text">{REASONS.SIGNERS_DOWN!.title}</p>
            <p className="mt-0.5 text-muted">
              {upCount} of 3 signers answered their health check. A proof needs 2. You can still look up your ME ID.
            </p>
          </div>
        )}

        <ol className="vr-steps grid gap-2" aria-label="Verify steps">
          {STEPS.map((title, i) => {
            const n = i + 1;
            return (
              <li key={n}>
                <StepCard n={n} title={title} description={descriptions[n]} state={stateOf(n)}>
                  {problem?.step === n ? <ProblemBox p={problem} onReset={reset} /> : body(n)}
                </StepCard>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="vr-side min-w-0">
        <div className="vr-intro">
          <p className="dd-sub">
            <span className="dd-ink">
              Your ME ID lives on ME Hub, where Solidity contracts cannot read it. Verify checks it, two of three independent signers each light their lamp for it, and the proof goes into the <code className="ident">MeIdRegistry</code> on ME testnet for 30 days.
            </span>
          </p>
          <div role="group" aria-label="View" className="vr-views">
            {(["user", "dev"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
                {v === "user" ? "User view" : "Developer view"}
              </button>
            ))}
          </div>
        </div>
        {view === "user" ? <Aside up={up} /> : <DevPanel s={dev} />}
      </div>
    </div>
  );

  function body(n: number) {
    if (n === 1) {
      if (wrongChain)
        return (
          <div className="grid gap-3">
            <p className="text-[14.5px]">
              MetaMask is on another network. Verify runs on <b>ME testnet</b>, EVM chain 400.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" onClick={addNetwork} disabled={!!busy}>
                Add ME testnet
              </button>
              <button type="button" className="btn btn-quiet" onClick={reset}>
                Use another wallet
              </button>
            </div>
            {busy && <Busy text={busy} />}
          </div>
        );
      if (wallet === "mepass") return <MePassAddress onBack={reset} onDone={(a) => { setAddress(a); find(a); }} />;
      return (
        <div className="grid gap-3">
          <WalletPicker onPick={connect} className="vr-wallets" />
          {busy && <Busy text={busy} />}
        </div>
      );
    }
    if (n === 2) {
      if (busy || !found) return <Busy text={busy ?? "Reading ME Hub"} />;
      return (
        <div className="grid gap-4">
          <MeIdRow f={found} />
          {found.sub && isMe1(found.me1) && wallet !== "metamask" && (
            <fieldset className="grid gap-2">
              <legend className="mono-label mb-2">The 0x address apps will see</legend>
              {[toEvm(found.main), toEvm(found.sub)].map((e, i) => (
                <label key={e} className={cn("flex cursor-pointer items-center gap-3 rounded-[3px] border p-3 text-[14px]", subject === e ? "border-accent/60 bg-raised" : "border-line")}>
                  <input type="radio" name="subject" checked={subject === e} onChange={() => setSubject(e)} className="accent-[var(--accent)]" />
                  <span className="font-mono text-[13px]">{shorten(e, 8, 6)}</span>
                  <span className="text-muted">{i === 0 ? "main address" : "linked sub-account"}</span>
                </label>
              ))}
            </fieldset>
          )}
          {proofValid && !renewing ? (
            <div className="grid gap-4">
              <p className="text-[14.5px]">
                <b>Already verified.</b> This wallet has a proof in the registry until {day.format(new Date(existing!.record!.expiresAt * 1000))}.
              </p>
              <Certificate holder={subject!} level={existing!.record!.kycLevel} issuedAt={iso(existing!.record!.issuedAt)} expiresAt={iso(existing!.record!.expiresAt)} signers={{ agreed: 2, total: 3 }} size="compact" />
              <div className="flex flex-wrap gap-2">
                {returnTo && (
                  <a className="btn btn-primary" href={returnTo}>
                    Return to {app ?? "the app"}
                    <ArrowIcon className="size-4" />
                  </a>
                )}
                <button type="button" className={cn("btn", returnTo ? "btn-quiet" : "btn-primary")} onClick={() => { setRenewing(true); prove(); }}>
                  Renew for 30 days
                </button>
                <a className="btn btn-quiet" href={`/check/${subject}`}>
                  View in Check
                </a>
              </div>
            </div>
          ) : (
            <div className="grid gap-3">
              {proofExpired && (
                <p className="rounded-[3px] border border-warning/50 px-3 py-2 text-[14px]">
                  <b className="text-warning-text">Your proof expired</b> on {day.format(new Date(existing!.record!.expiresAt * 1000))}. Contracts stop accepting it. Renew it below; it takes a minute.
                </p>
              )}
              <div>
                <button type="button" className="btn btn-primary" onClick={prove}>
                  {proofExpired ? "Renew the proof" : "Prove it's your wallet"}
                  <ArrowIcon className="size-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      );
    }
    if (n === 3) {
      if (wallet === "mepass" && chal?.transfer && req) return <Transfer c={chal} from={address!} signers={signers} />;
      return <Busy text={busy ?? "Preparing"} />;
    }
    if (n === 4)
      return (
        <div className="grid gap-3">
          <SignerTrio signers={SIGNERS.map((s, i) => ({ name: s.name, state: signers[i]! }))} threshold={THRESHOLD} />
          {busy && <Busy text={busy} />}
        </div>
      );
    if (n === 5) return <Busy text={busy ?? "Recording"} />;
    if (n === 6 && done && subject)
      return (
        <div className="grid gap-4">
          <Certificate holder={subject} level={done.level} issuedAt={iso(done.issuedAt)} expiresAt={iso(done.expiresAt)} signers={{ agreed: done.agreed, total: 3 }} txHash={done.txHash} txStatus="confirmed" txHref={done.href ?? undefined} />
          <div className="flex flex-wrap gap-2">
            {returnTo && (
              <a className="btn btn-primary" href={returnTo}>
                Return to {app ?? "the app"}
                <ArrowIcon className="size-4" />
              </a>
            )}
            <ShareButton subject={subject} primary={!returnTo} />
            <a className="btn btn-quiet" href={`/check/${subject}`}>
              View in Check
            </a>
          </div>
        </div>
      );
    return null;
  }
}

function Busy({ text }: { text: string }) {
  return (
    <p role="status" className="flex items-center gap-2.5 text-[14px] text-muted">
      <span className="dot motion-safe:animate-pulse bg-accent" aria-hidden />
      {text}
    </p>
  );
}

function ProblemBox({ p, onReset }: { p: Problem; onReset: () => void }) {
  return (
    <div role="alert" className="grid gap-3">
      <div>
        <p className="text-[15.5px] font-semibold text-error-text">{p.title}</p>
        <p className="mt-1 max-w-[62ch] text-[14.5px] leading-relaxed text-muted">{p.body}</p>
        {p.code === "NO_ME_ID" && (
          <p className="mt-2 text-[14px]">
            <a className="link" href={TESTNET.faucet} target="_blank" rel="noreferrer">
              Get a testnet ME ID from the ME faucet <ExternalIcon className="inline size-3.5" />
            </a>
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {p.retry && (
          <button type="button" className="btn btn-primary" onClick={p.retry}>
            {p.retryLabel ?? "Try again"}
          </button>
        )}
        <button type="button" className="btn btn-quiet" onClick={onReset}>
          Use another wallet
        </button>
      </div>
      <p className="font-mono text-[11.5px] text-muted">{p.code}</p>
    </div>
  );
}

function MeIdRow({ f }: { f: Lookup }) {
  if (!f.meId) return null;
  return (
    <dl className="grid gap-px overflow-hidden rounded-[3px] border border-line bg-line sm:grid-cols-3">
      <div className="bg-surface p-3">
        <dt className="mono-label">Level</dt>
        <dd className="mt-1.5">
          <LevelBadge level={f.meId.level} />
        </dd>
      </div>
      <div className="bg-surface p-3">
        <dt className="mono-label">Status</dt>
        <dd className={cn("mt-1.5 text-[14.5px] font-medium", f.meId.status === "active" ? "text-success-text" : "text-warning-text")}>{f.meId.status === "active" ? "Active" : "Inactive"}</dd>
      </div>
      <div className="bg-surface p-3">
        <dt className="mono-label">DID</dt>
        <dd className="mt-1.5 font-mono text-[13px]">{f.meId.did}</dd>
      </div>
      {f.main !== f.me1 && (
        <div className="bg-surface p-3 sm:col-span-3">
          <dt className="mono-label">Linked to</dt>
          <dd className="mt-1.5 text-[14px]">
            This wallet is the sub-account of <AddressChip address={f.main} />, which holds the ME ID.
          </dd>
        </div>
      )}
    </dl>
  );
}

function MePassAddress({ onDone, onBack }: { onDone: (a: string) => void; onBack: () => void }) {
  const [v, setV] = useState("");
  const [err, setErr] = useState("");
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const a = v.trim();
        if (!isMe1(a)) return setErr("Paste the me1 address shown in ME Pass.");
        onDone(a);
      }}
    >
      <label htmlFor="mepass-addr" className="text-[14.5px]">
        ME Pass cannot sign messages, so you prove the wallet with a tiny transfer. First, paste its <b>me1</b> address.
      </label>
      <div className="flex flex-wrap gap-2">
        <input id="mepass-addr" value={v} onChange={(e) => { setV(e.target.value); setErr(""); }} placeholder="me1..." spellCheck={false} autoComplete="off" className="h-11 min-w-0 flex-1 rounded-[3px] border border-line-strong bg-bg px-3 font-mono text-[14px] outline-none focus:border-accent" />
        <button type="submit" className="btn btn-primary">
          Continue
        </button>
      </div>
      {err && <p className="text-[13.5px] text-error-text">{err}</p>}
      <button type="button" className="link w-max text-[13.5px]" onClick={onBack}>
        Choose another wallet
      </button>
    </form>
  );
}

function Transfer({ c, from, signers }: { c: Challenge; from: string; signers: SignerState[] }) {
  const t = c.transfer!;
  const [left, setLeft] = useState(() => t.expiresAt - Math.floor(Date.now() / 1000));
  useEffect(() => {
    const id = setInterval(() => setLeft(t.expiresAt - Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, [t.expiresAt]);
  const mm = Math.max(0, Math.floor(left / 60));
  const ss = String(Math.max(0, left % 60)).padStart(2, "0");
  const checking = signers.some((s) => s === "checking");
  return (
    <div className="grid gap-4 sm:grid-cols-[148px_minmax(0,1fr)]">
      <div className="grid content-start gap-2">
        <Qr value={t.to} label={`QR code of the address ${t.to}`} className="size-[148px]" />
        <p className="text-center text-[12px] text-muted">Scan for the address</p>
      </div>
      <div className="grid content-start gap-3">
        <p className="text-[14.5px]">
          From <span className="font-mono text-[13px]">{shorten(from, 8, 6)}</span> in ME Pass, send exactly this amount, with the code in the memo:
        </p>
        <dl className="grid gap-px overflow-hidden rounded-[3px] border border-line bg-line">
          {[
            ["To", t.to],
            ["Amount", `${t.amountMec} MEC`],
            ["Memo", t.memo],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center gap-3 bg-surface px-3 py-2.5">
              <dt className="mono-label w-16 flex-none">{k}</dt>
              <dd className="min-w-0 flex-1 truncate font-mono text-[13.5px]">{v}</dd>
              <CopyButton text={v!.replace(/ MEC$/, "")} label={`Copy ${k!.toLowerCase()}`} />
            </div>
          ))}
        </dl>
        <p role="status" className="flex items-center gap-2.5 text-[14px]">
          <span className="dot motion-safe:animate-pulse bg-info" aria-hidden />
          <span>
            {checking ? "Checking ME testnet for your transfer" : "Waiting for your transfer"} · <span className="font-mono tabular-nums">{mm}:{ss}</span> left
          </span>
        </p>
        <p className="text-[13px] text-muted">The amount is under 0.001 testnet MEC. It proves you control the wallet; nothing else is asked of it.</p>
      </div>
    </div>
  );
}

function ShareButton({ subject, primary }: { subject: string; primary: boolean }) {
  const [copied, setCopied] = useState(false);
  const url = typeof window === "undefined" ? `/check/${subject}` : `${window.location.origin}/check/${subject}`;
  return (
    <button
      type="button"
      className={cn("btn", primary ? "btn-primary" : "btn-quiet")}
      onClick={async () => {
        const nav = navigator as Navigator & { share?: (d: { title: string; url: string }) => Promise<void> };
        if (nav.share) {
          try {
            await nav.share({ title: "My ME ID proof", url });
            return;
          } catch {
            // closed the share sheet: fall back to copying
          }
        }
        await navigator.clipboard?.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
    >
      {copied ? "Link copied" : "Share"}
    </button>
  );
}

function Aside({ up }: { up: SignerHealth[] | null }) {
  return (
    <aside className="vr-aside grid gap-3">
      <div className="rounded-[3px] border border-line bg-surface p-5">
        <p className="mono-label">The signers, live</p>
        <ul className="mt-3 grid gap-2">
          {SIGNERS.map((s) => {
            const h = up?.find((x) => x.url === s.url);
            return (
              <li key={s.url} className="flex items-center gap-2.5 text-[14px]">
                <span className={cn("dot", !up ? "bg-line-strong" : h?.up ? "bg-success" : "bg-error")} aria-hidden />
                <span className="flex-1">{s.name}</span>
                <span className="font-mono text-[12px] text-muted">{!up ? "checking" : h?.up ? "up, reads ME Hub" : h?.hub === "down" ? "can't reach ME Hub" : "not answering"}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-[13px] leading-relaxed text-muted">Three hosts, three keys. Each reads ME Hub on its own; a proof needs two to agree.</p>
      </div>
      <div className="rounded-[3px] border border-line bg-surface p-5 text-[14px] leading-relaxed">
        <p className="mono-label">What leaves your wallet</p>
        <ul className="mt-3 grid gap-2 text-muted">
          <li>MetaMask and Keplr: one signed message. No transaction, no MEC.</li>
          <li>ME Pass: one transfer of under 0.001 testnet MEC.</li>
          <li>The registry stores a hash of your DID, your level and the dates. Never the DID itself.</li>
        </ul>
      </div>
    </aside>
  );
}
