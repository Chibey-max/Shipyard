import type { Metadata } from "next";
import Link from "next/link";
import { VoteFlow } from "@/components/vote/vote-flow";
import { TESTNET } from "@/lib/me";
import "../docs.css";

export const metadata: Metadata = {
  title: "Vote in the live poll",
  description: "A one-person-one-vote poll on ME testnet, built from the Shipyard poll template. Your ME ID decides whether your vote counts, not your wallet count.",
};

const STEPS = [
  { n: "1", title: "Verify your ME ID", body: "Once per wallet, free. Two of three signers check ME Hub and record a proof in the Shipyard registry." },
  { n: "2", title: "Connect MetaMask and vote", body: "The poll reads the registry. A verified wallet votes once; it pays a little testnet MEC for gas." },
  { n: "3", title: "Try a second wallet", body: "Another wallet of the same person is turned away by the contract itself, with SeatTaken." },
];

export default function VotePage() {
  return (
    <div className="container-x pb-24 pt-32 sm:pt-36">
      <header className="max-w-[760px]">
        <p className="eyebrow">
          <span className="eyebrow-index">TPL</span>
          <span className="eyebrow-rule" />
          Try it live
        </p>
        <h1 className="page-title mt-5">One person, one vote, on ME testnet</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-muted">
          A real contract built from the{" "}
          <Link href="/templates" className="docs-link">
            poll template
          </Link>
          . Your ME ID decides whether your vote counts, not your wallet count.
        </p>
      </header>

      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <VoteFlow />
        <ol className="grid content-start gap-6">
          {STEPS.map((s) => (
            <li key={s.n} className="flex gap-4">
              <span className="font-mono text-[13px] text-muted">{s.n}</span>
              <div>
                <p className="font-medium">{s.title}</p>
                <p className="mt-1 text-[14.5px] leading-relaxed text-muted">{s.body}</p>
              </div>
            </li>
          ))}
          <li className="text-[14px] text-muted">
            No ME ID yet? The{" "}
            <a href={TESTNET.faucet} target="_blank" rel="noreferrer" className="docs-link">
              ME faucet
            </a>{" "}
            gives a fresh wallet testnet MEC and a level 1 testnet ME ID.
          </li>
        </ol>
      </div>
    </div>
  );
}
