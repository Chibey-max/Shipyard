"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalIcon } from "@/components/icons";
import { CopyButton } from "@/components/shipyard/copy-button";
import type { WalletId } from "@/components/shipyard/wallet-picker";
import { shorten } from "@/lib/me";
import { cn } from "@/lib/utils";
import { agreement, RELAYER, SIGNERS, type AttestRequest, type Challenge, type SignerAnswer } from "@/lib/verify";

export type DevState = {
  address: string | null;
  subject: string | null;
  wallet: WalletId | null;
  chal: Challenge | null;
  req: AttestRequest | null;
  answers: SignerAnswer[];
  done: { txHash: string; href: string | null } | null;
  min: number;
};

type Part = "A" | "B" | "C" | "D" | "E" | "F";

const PARTS: { n: Part; tab: string; title: string }[] = [
  { n: "A", tab: "Proof", title: "The signed proof" },
  { n: "B", tab: "Signers", title: "The signers" },
  { n: "C", tab: "Tx", title: "The registry transaction" },
  { n: "D", tab: "API", title: "The API calls" },
  { n: "E", tab: "Contract", title: "In your contract" },
  { n: "F", tab: "CLI", title: "The same from the terminal" },
];

/**
 * Verify's developer view: what each step really sent and got back, filled in as the steps complete. One part shows at
 * a time behind a row of tabs, so the view fits beside the light without scrolling, and the part a step has just filled
 * comes forward by itself.
 */
export function DevPanel({ s }: { s: DevState }) {
  const agreed = s.answers.length ? agreement(s.answers) : null;
  const proof = agreed?.attestation ?? null;
  const shownReq = s.req ? { ...s.req, proof: redact(s.req.proof) } : null;
  const who = s.address ?? "<address>";
  const filled: Record<Part, boolean> = { A: !!proof, B: s.answers.length > 0, C: !!s.done, D: !!shownReq, E: true, F: true };

  const [open, setOpen] = useState<Part>("D");
  const was = useRef(filled);
  useEffect(() => {
    const before = was.current;
    was.current = filled;
    const next = (["C", "A", "B", "D"] as const).find((n) => filled[n] && !before[n]);
    if (next) setOpen(next);
    else if (!filled.D && before.D) setOpen("D");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filled.A, filled.B, filled.C, filled.D]);

  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  function onKey(e: React.KeyboardEvent) {
    const i = PARTS.findIndex((p) => p.n === open);
    const j = e.key === "ArrowRight" ? (i + 1) % PARTS.length : e.key === "ArrowLeft" ? (i + PARTS.length - 1) % PARTS.length : e.key === "Home" ? 0 : e.key === "End" ? PARTS.length - 1 : -1;
    if (j < 0) return;
    e.preventDefault();
    setOpen(PARTS[j].n);
    tabs.current[j]?.focus();
  }

  const part = PARTS.find((p) => p.n === open) ?? PARTS[3];
  const notes: Record<Part, string> = {
    A: "EIP-712 MeIdAttestation, the statement two signers agree on",
    B: "each signature is checked against the signer it names",
    C: "MeIdRegistry.submit, sent and paid for by the relayer",
    D: `any of the three signers, then the relayer (${new URL(RELAYER).host})`,
    E: "the Solidity kit, @shipyard-me/contracts",
    F: "shipyard attest runs these steps with a local key",
  };

  return (
    <aside className="vr-dev grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2.5" aria-label="Developer view">
      <div role="tablist" aria-label="What the steps send and get back" className="vr-dev-tabs" onKeyDown={onKey}>
        {PARTS.map((p, i) => (
          <button
            key={p.n}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`vr-dev-tab-${p.n}`}
            aria-selected={open === p.n}
            aria-controls="vr-dev-part"
            tabIndex={open === p.n ? 0 : -1}
            data-filled={filled[p.n] || undefined}
            onClick={() => setOpen(p.n)}
          >
            <b aria-hidden="true">{p.n}</b>
            {p.tab}
          </button>
        ))}
      </div>

      <section role="tabpanel" id="vr-dev-part" aria-labelledby={`vr-dev-tab-${open}`} className={cn("vr-dev-part rounded-[3px] border bg-surface p-4", filled[open] ? "border-line-strong" : "border-line")}>
        <header className="mb-3">
          <h3 className="flex items-baseline gap-2.5 text-[14.5px] font-semibold tracking-[-0.01em]">
            <span className={cn("font-mono text-[11px] font-normal", filled[open] ? "text-accent-text" : "text-muted")}>{part.n}</span>
            {part.title}
          </h3>
          <p className="mt-1 text-[12.5px] text-muted">{notes[open]}</p>
        </header>

        {open === "A" &&
          (proof ? (
            <Json value={{ subject: proof.subject, didHash: proof.didHash, kycLevel: proof.kycLevel, issuedAt: proof.issuedAt, expiresAt: proof.expiresAt, nonce: proof.nonce }} />
          ) : (
            <Waiting text="Fills in at step 4, when the signers answer." />
          ))}

        {open === "B" &&
          (s.answers.length ? (
            <ul className="grid gap-1.5 font-mono text-[12px]">
              {SIGNERS.map((sg) => {
                const a = s.answers.find((x) => x.url === sg.url);
                const used = a?.ok && agreed?.signers.some((x) => x.toLowerCase() === a.signed.signer.toLowerCase());
                return (
                  <li key={sg.url} className="grid grid-cols-[88px_minmax(0,1fr)] gap-2">
                    <span className="text-muted">{sg.name}</span>
                    <span className={cn("truncate", a?.ok ? (used ? "text-success-text" : "text-text") : "text-error-text")}>
                      {!a ? "no answer" : a.ok ? `${shorten(a.signed.signer, 6, 4)}  ${shorten(a.signed.signature, 10, 6)}${used ? "  used" : ""}` : `${a.code}: ${a.message}`}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Waiting text="Fills in at step 4." />
          ))}

        {open === "C" &&
          (s.done ? (
            s.done.href ? (
              <a className="link inline-flex items-center gap-1.5 font-mono text-[12.5px]" href={s.done.href} target="_blank" rel="noreferrer">
                {shorten(s.done.txHash, 12, 8)} <ExternalIcon className="size-3.5" />
              </a>
            ) : (
              <span className="font-mono text-[12.5px]">{s.done.txHash}</span>
            )
          ) : (
            <Waiting text="Fills in at step 5." />
          ))}

        {open === "D" && (
          <Code
            text={[
              `GET /challenge?address=${who}&nonce=…&issuedAt=…`,
              "",
              "POST /attest",
              JSON.stringify(shownReq ?? { address: who, minLevel: s.min, nonce: "0x…", issuedAt: 0, proof: { type: proofType(s.wallet) } }, null, 2),
              "",
              "POST /relay { attestation, signatures }",
            ].join("\n")}
          />
        )}

        {open === "E" && (
          <Code
            text={`import {MeIdGated} from "@shipyard-me/contracts/MeIdGated.sol";

contract Poll is MeIdGated {
    constructor(IMeIdRegistry r) MeIdGated(r) {}

    function vote(uint8 option) external onlyMeId(${s.min}) {
        // only wallets with a live proof at level ${s.min} or more get here
    }
}`}
          />
        )}

        {open === "F" && <Code text={`shipyard attest ${who}`} prompt />}
      </section>
    </aside>
  );
}

function proofType(w: WalletId | null) {
  return w === "keplr" ? "keplr" : w === "mepass" ? "transfer" : "personal_sign";
}

function redact(p: AttestRequest["proof"]) {
  if (p.type === "transfer") return p;
  return { ...p, signature: shorten(p.signature, 12, 6) };
}

function Waiting({ text }: { text: string }) {
  return <p className="rounded-[2px] border border-dashed border-line px-3 py-2.5 font-mono text-[12px] text-muted">{text}</p>;
}

function Json({ value }: { value: unknown }) {
  return <Code text={JSON.stringify(value, null, 2)} />;
}

function Code({ text, prompt }: { text: string; prompt?: boolean }) {
  return (
    <div className="relative">
      <pre className="max-h-[300px] overflow-auto rounded-[2px] bg-term p-3 pr-12 font-mono text-[12px] leading-relaxed text-text">
        {prompt && <span className="select-none text-accent-text">$ </span>}
        {text}
      </pre>
      <CopyButton text={text} className="absolute right-2 top-2" size="xs" />
    </div>
  );
}
