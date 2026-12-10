import { cn } from "@/lib/utils";
import { AddressChip } from "./address-chip";
import { LevelBadge } from "./level-badge";
import { Seal } from "./seal";
import { TxLink, type TxStatus } from "./tx-link";

export type CertificateState = "valid" | "expired" | "revoked";

export type CertificateProps = {
  holder: string;
  level: number;
  issuedAt: string;
  expiresAt: string;
  signers: { agreed: number; total: number };
  txHash?: string;
  txStatus?: TxStatus;
  txHref?: string;
  /** Defaults to valid or expired from expiresAt. Revoked must be passed. */
  state?: CertificateState;
  size?: "full" | "compact";
  className?: string;
};

const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const date = (s: string) => fmt.format(new Date(s));

/** The ME ID proof drawn as a ship's classification certificate. The brand's signature object. */
export function Certificate(p: CertificateProps) {
  const state: CertificateState = p.state ?? (Date.parse(p.expiresAt) < Date.now() ? "expired" : "valid");
  return p.size === "compact" ? <Compact {...p} state={state} /> : <Full {...p} state={state} />;
}

const tone = {
  valid: "text-accent",
  expired: "text-muted",
  revoked: "text-muted",
} as const;

function Full({ holder, level, issuedAt, expiresAt, signers, txHash, txStatus = "confirmed", txHref, state, className }: CertificateProps & { state: CertificateState }) {
  const statement =
    state === "valid" ? "This wallet belongs to a verified person." : state === "expired" ? "This proof has expired." : "This proof was revoked.";
  const need = Math.max(1, Math.min(level, 2));
  const sub =
    state === "valid" ? (
      <>
        Recorded in the <code>MeIdRegistry</code> on ME testnet. Contracts that ask for <code>onlyMeId({need})</code> let this wallet through.
      </>
    ) : state === "expired" ? (
      <>It ran out on {date(expiresAt)}. Contracts stop accepting a proof once it expires. Renew it in Verify.</>
    ) : (
      <>The ME ID behind it is no longer active, so the signers withdrew the proof.</>
    );
  const dead = state !== "valid";
  return (
    <article aria-label={`ME ID certificate, ${state}`} className={cn("@container relative rounded-[3px] border border-line-strong bg-surface p-[7px]", className)}>
      <div className="relative rounded-[3px] border border-line px-5 pb-5 pt-4 @md:px-7 @md:pb-6 @md:pt-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
          <div className="min-w-0">
            <header className="flex items-center gap-3">
              <span className="mono-label whitespace-nowrap text-text">Certificate of ME ID</span>
              <span aria-hidden className="hidden h-[5px] flex-1 border-y border-line-strong @sm:block" />
            </header>
            <p className="mt-1 font-mono text-[11px] tracking-[0.06em] text-muted">mechain_400-1 · EVM 400</p>
            <h3 className={cn("mt-4 text-[21px] font-semibold leading-[1.12] tracking-[-0.025em] @sm:mt-5 @sm:text-[23px] @md:text-[28px]", dead && "text-muted")}>{statement}</h3>
          </div>
          <div className={cn("relative -mr-1 -mt-0.5", tone[state])}>
            <Seal level={level} className="size-[68px] @sm:size-[84px] @md:size-[112px]" />
            {dead && <Stamp state={state} />}
          </div>
        </div>
        <p className="mt-3 max-w-[52ch] text-[14.5px] leading-relaxed text-muted [&_code]:text-[13px] [&_code]:text-text">{sub}</p>

        <dl className="mt-5 grid grid-cols-1 border-t border-line @lg:grid-cols-2">
          <Field label="Holder">
            <AddressChip address={holder} />
          </Field>
          <Field label="Level" col="left">
            <LevelBadge level={level} muted={dead} />
          </Field>
          <Field label="Signers" col="right">
            <SignerDots agreed={signers.agreed} total={signers.total} dim={dead} />
          </Field>
          <Field label="Issued" col="left">
            <span className="font-mono text-[14px]">{date(issuedAt)}</span>
          </Field>
          <Field label={state === "expired" ? "Expired" : "Expires"} col="right">
            <span className={cn("font-mono text-[14px]", state === "expired" && "text-warning-text")}>{date(expiresAt)}</span>
          </Field>
          {txHash && (
            <Field label="Registry">
              <TxLink hash={txHash} status={txStatus} href={txHref} />
            </Field>
          )}
        </dl>
      </div>
    </article>
  );
}

function Field({ label, children, col = "full" }: { label: string; children: React.ReactNode; col?: "full" | "left" | "right" }) {
  return (
    <div
      className={cn(
        "flex min-h-[56px] items-center justify-between gap-4 border-b border-line py-2.5",
        col === "full" && "flex-col items-start gap-2 py-3 @sm:flex-row @sm:items-center @sm:gap-4 @sm:py-2.5 @lg:col-span-2",
        col === "left" && "@lg:border-r @lg:pr-5",
        col === "right" && "@lg:pl-5",
      )}
    >
      <dt className="mono-label">{label}</dt>
      <dd className="min-w-0 max-w-full">{children}</dd>
    </div>
  );
}

export function SignerDots({ agreed, total, dim }: { agreed: number; total: number; dim?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="inline-flex gap-1" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={cn("size-2.5 rounded-full border", i < agreed ? (dim ? "border-muted bg-muted" : "border-accent bg-accent") : "border-line-strong")} />
        ))}
      </span>
      <span className="whitespace-nowrap font-mono text-[13.5px]">
        {agreed} of {total} agree
      </span>
    </span>
  );
}

function Stamp({ state }: { state: "expired" | "revoked" }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
      <div
        className={cn(
          "-rotate-[14deg] rounded-[7px] border-2 bg-surface p-[2px]",
          state === "expired" ? "border-warning text-warning-text" : "border-error text-error-text",
        )}
      >
        <div className="rounded-[4px] border border-current px-2 py-0.5 font-mono text-[11px] font-semibold tracking-[0.24em] @md:px-2.5 @md:text-[13px]">
          {state === "expired" ? "EXPIRED" : "REVOKED"}
        </div>
      </div>
    </div>
  );
}

function Compact({ holder, level, expiresAt, state, className }: CertificateProps & { state: CertificateState }) {
  return (
    <article aria-label={`ME ID proof, ${state}`} className={cn("flex items-center gap-3.5 rounded-[3px] border border-line-strong bg-surface p-2.5 pr-4", className)}>
      <span className={cn("grid size-[56px] flex-none place-items-center rounded-[3px] border border-line bg-bg/40", tone[state])}>
        <Seal level={level} className="size-[50px]" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[14.5px] font-semibold tracking-[-0.01em]">ME ID proof</span>
          <LevelBadge level={level} muted={state !== "valid"} />
        </div>
        <p className={cn("mt-1 font-mono text-[12px]", state === "valid" ? "text-muted" : state === "expired" ? "text-warning-text" : "text-error-text")}>
          {state === "valid" ? `expires ${date(expiresAt)}` : state === "expired" ? `expired ${date(expiresAt)}` : "revoked"}
        </p>
        <p className="truncate font-mono text-[12px] text-muted" title={holder}>
          {holder.slice(0, 10)}…{holder.slice(-5)}
        </p>
      </div>
    </article>
  );
}
