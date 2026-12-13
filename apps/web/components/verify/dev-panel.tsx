"use client";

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

/** Verify's developer view: what each step really sent and got back, filled in as the steps complete. */
export function DevPanel({ s }: { s: DevState }) {
  const agreed = s.answers.length ? agreement(s.answers) : null;
  const proof = agreed?.attestation ?? null;
  const shownReq = s.req ? { ...s.req, proof: redact(s.req.proof) } : null;
  const who = s.address ?? "<address>";

  return (
    <aside className="grid min-w-0 gap-3 lg:sticky lg:top-28" aria-label="Developer view">
      <Block n="A" title="The signed proof" note="EIP-712 MeIdAttestation, the statement two signers agree on" filled={!!proof}>
        {proof ? (
          <Json value={{ subject: proof.subject, didHash: proof.didHash, kycLevel: proof.kycLevel, issuedAt: proof.issuedAt, expiresAt: proof.expiresAt, nonce: proof.nonce }} />
        ) : (
          <Waiting text="Fills in at step 4, when the signers answer." />
        )}
      </Block>

      <Block n="B" title="The signers" note="each signature is checked against the signer it names" filled={s.answers.length > 0}>
        {s.answers.length ? (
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
        )}
      </Block>

      <Block n="C" title="The registry transaction" note="MeIdRegistry.submit, sent and paid for by the relayer" filled={!!s.done}>
        {s.done ? (
          s.done.href ? (
            <a className="link inline-flex items-center gap-1.5 font-mono text-[12.5px]" href={s.done.href} target="_blank" rel="noreferrer">
              {shorten(s.done.txHash, 12, 8)} <ExternalIcon className="size-3.5" />
            </a>
          ) : (
            <span className="font-mono text-[12.5px]">{s.done.txHash}</span>
          )
        ) : (
          <Waiting text="Fills in at step 5." />
        )}
      </Block>

      <Block n="D" title="The API calls" note={`any of the three signers, then the relayer (${new URL(RELAYER).host})`} filled={!!shownReq}>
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
      </Block>

      <Block n="E" title="In your contract" note="the Solidity kit, @shipyard-me/contracts" filled>
        <Code
          text={`import {MeIdGated} from "@shipyard-me/contracts/MeIdGated.sol";

contract Poll is MeIdGated {
    constructor(IMeIdRegistry r) MeIdGated(r) {}

    function vote(uint8 option) external onlyMeId(${s.min}) {
        // only wallets with a live proof at level ${s.min} or more get here
    }
}`}
        />
      </Block>

      <Block n="F" title="The same from the terminal" note="shipyard attest runs these steps with a local key" filled>
        <Code text={`shipyard attest ${who}`} prompt />
      </Block>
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

function Block({ n, title, note, filled, children }: { n: string; title: string; note: string; filled: boolean; children: React.ReactNode }) {
  return (
    <section className={cn("rounded-[3px] border bg-surface p-4 transition-colors duration-300", filled ? "border-line-strong" : "border-line")}>
      <header className="mb-3 flex items-baseline gap-2.5">
        <span className={cn("font-mono text-[11px]", filled ? "text-accent-text" : "text-muted")}>{n}</span>
        <h3 className="text-[14.5px] font-semibold tracking-[-0.01em]">{title}</h3>
        <span className="ml-auto hidden truncate text-[12px] text-muted xl:block">{note}</span>
      </header>
      {children}
    </section>
  );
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
