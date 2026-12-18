import type { Metadata } from "next";
import Link from "next/link";
import { ArrowIcon, ExternalIcon } from "@/components/icons";
import { CodeBlock } from "@/components/shipyard/code-block";
import { BOT_LINK, BOT_USERNAME } from "@/lib/docs";
import "../docs.css";

export const metadata: Metadata = {
  title: "Signals",
  description: "ME testnet alerts in Telegram: transactions on an address, new ME IDs, new contracts and large MEC transfers. Plus deploy and test reports from the Shipyard CLI.",
};

const WATCHES = [
  { cmd: "/watch <me1 or 0x>", what: "Every transaction from, to or calling an account, failed ones included. me1 and 0x count as the same account." },
  { cmd: "/watch deploys", what: "New EVM contracts and CosmWasm instances, with the contract address." },
  { cmd: "/watch meid", what: "New ME IDs and ME ID status changes." },
  { cmd: "/watch transfers <MEC>", what: "MEC transfers at or above the amount you set, bank or EVM. Fees are left out." },
];

const STEPS = [
  {
    title: "Open the bot",
    body: (
      <>
        Message{" "}
        <a href={BOT_LINK} target="_blank" rel="noreferrer" className="docs-link">
          @{BOT_USERNAME}
        </a>{" "}
        privately, or add it to a group. Alerts go to the chat where you set the watch.
      </>
    ),
  },
  {
    title: "Tell it what to watch",
    body: (
      <>
        Send a <code className="font-mono text-text">/watch</code> command. <code className="font-mono text-text">/watches</code> lists them and{" "}
        <code className="font-mono text-text">/unwatch</code> stops one. A chat holds up to 20.
      </>
    ),
  },
  {
    title: "Link the CLI (optional)",
    body: (
      <>
        Run <code className="font-mono text-text">shipyard login --telegram</code> and send the code to the bot. Your deploys, test runs and proofs then report to
        the same chat.
      </>
    ),
  },
];

export default function SignalsPage() {
  return (
    <div className="container-x pb-24 pt-32 sm:pt-36">
      <header className="max-w-[760px]">
        <p className="eyebrow">
          <span className="eyebrow-index">SIG</span>
          <span className="eyebrow-rule" />
          Signals
        </p>
        <h1 className="page-title mt-5">ME testnet, in your Telegram</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-muted">
          Watch an address, new contracts, new ME IDs or large transfers, and get a short alert with an explorer link. Your own deploys and test runs can report
          there too.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <a href={BOT_LINK} target="_blank" rel="noreferrer" className="btn btn-primary">
            Open @{BOT_USERNAME}
            <ExternalIcon className="size-4" />
          </a>
          <Link href="/docs/signals" className="btn btn-quiet">
            Read the docs
            <ArrowIcon className="size-4" />
          </Link>
        </div>
      </header>

      <section className="mt-16" aria-labelledby="how">
        <h2 id="how" className="text-[22px] font-semibold tracking-[-0.02em]">
          Set it up in a minute
        </h2>
        <ol className="mt-6 grid gap-5 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="card ticks p-6">
              <span className="font-mono text-[12px] text-accent-text">0{i + 1}</span>
              <h3 className="mt-3 text-[17px] font-semibold tracking-[-0.01em]">{s.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16" aria-labelledby="watches">
        <h2 id="watches" className="text-[22px] font-semibold tracking-[-0.02em]">
          What you can watch
        </h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {WATCHES.map((w) => (
            <li key={w.cmd} className="card p-6">
              <code className="font-mono text-[14px] text-text">{w.cmd}</code>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{w.what}</p>
            </li>
          ))}
        </ul>
        <p className="mt-5 max-w-[760px] text-[14.5px] leading-relaxed text-muted">
          The bot reads every new block once a minute and matches it against every watch, so alerts usually arrive within a minute or two.
        </p>
      </section>

      <section className="mt-16 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" aria-labelledby="cli">
        <div>
          <h2 id="cli" className="text-[22px] font-semibold tracking-[-0.02em]">
            From your terminal
          </h2>
          <p className="mt-2 text-[15.5px] leading-relaxed text-muted">
            Message yourself when a long job ends, or post to a group whose admin ran <code className="font-mono text-text">/allow</code>. These commands ship in{" "}
            <code className="font-mono text-text">@shipyard-me/cli</code> 0.1.7.
          </p>
        </div>
        <CodeBlock
          lang="bash"
          code={`npm i -g @shipyard-me/cli
shipyard login --telegram            # then /link <code> in the bot
shipyard notify "deploy finished"
shipyard announce --group my-dao "the poll is open"`}
        />
      </section>

      <section className="mt-16 max-w-[760px]">
        <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Run a gated group too</h2>
        <p className="mt-2 text-[15.5px] leading-relaxed text-muted">
          The same bot can keep a group to verified people, one ME ID per seat.{" "}
          <Link href="/docs/telegram" className="docs-link">
            Set up the ME ID Gate
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
