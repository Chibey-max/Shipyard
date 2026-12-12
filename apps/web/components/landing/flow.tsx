import { AddressChip } from "@/components/shipyard/address-chip";
import { SignerDots } from "@/components/shipyard/certificate";
import { LevelBadge } from "@/components/shipyard/level-badge";
import { CONTRACTS } from "@/lib/chain";
import { Reveal } from "./reveal";

const HOLDER = "me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl";

const STATIONS: { title: string; mono?: boolean; where: string; body: string; detail: React.ReactNode }[] = [
  {
    title: "Wallet",
    where: "MetaMask, Keplr or ME Pass",
    body: "The person connects the wallet they want to use.",
    detail: <AddressChip address={HOLDER} />,
  },
  {
    title: "ME Hub",
    where: "x/did on mechain_400-1",
    body: "Shipyard reads the ME ID straight from ME's identity module.",
    detail: (
      <span className="flex items-center gap-2">
        <LevelBadge level={2} />
        <span className="font-mono text-[11.5px] text-success-text">ACTIVE</span>
      </span>
    ),
  },
  {
    title: "Three signers",
    where: "independent attesters",
    body: "Each signer checks the ME ID on its own. Two must agree.",
    detail: <SignerDots agreed={2} total={3} />,
  },
  {
    title: "MeIdRegistry",
    mono: true,
    where: "ME's EVM, chain 400",
    body: "The signed proof is stored on chain for 30 days.",
    detail: <AddressChip address={CONTRACTS.registry} />,
  },
  {
    title: "onlyMeId",
    mono: true,
    where: "your contract",
    body: "Your modifier reads the registry, and the call goes through.",
    detail: (
      <code className="rounded-full border border-success/40 px-2.5 py-1 font-mono text-[12px] text-success-text">
        onlyMeId(1) <span aria-label="passes">✓</span>
      </code>
    ),
  },
];

/** How an ME ID reaches Solidity, drawn as five stations on one line. */
export function Flow() {
  return (
    <Reveal as="ol" className="flow" aria-label="How ME ID reaches a Solidity contract" threshold={0.25}>
      <span className="flow-line" aria-hidden />
      {STATIONS.map((s, i) => (
        <li key={s.title} className="flow-step" style={{ "--i": i } as React.CSSProperties}>
          <span className="flow-mark" aria-hidden>
            {i + 1}
          </span>
          <div className="flow-card">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">{s.where}</p>
            <h3 className={s.mono ? "mt-1.5 font-mono text-[17px] font-medium leading-[28px]" : "mt-1.5 text-[19px] font-semibold tracking-[-0.015em]"}>{s.title}</h3>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">{s.body}</p>
            <div className="mt-4 min-h-8">{s.detail}</div>
          </div>
        </li>
      ))}
    </Reveal>
  );
}
