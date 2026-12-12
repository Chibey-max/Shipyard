import Link from "next/link";
import { shorten } from "@/lib/me";
import { CONTRACTS } from "@/lib/chain";

const HOLDER = "me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl";

function Bubble({ from, time, children, tone }: { from: string; time: string; children: React.ReactNode; tone?: "bot" | "sys" }) {
  return (
    <div className={tone === "sys" ? "tg-sys" : "tg-msg"}>
      {tone !== "sys" && <p className="tg-from">{from}</p>}
      <div className="text-[13.5px] leading-snug">{children}</div>
      {tone !== "sys" && <p className="tg-time">{time}</p>}
    </div>
  );
}

/** The harbor radio: a phone showing the gate and a deploy report. */
export function Telegram() {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="order-2 lg:order-1">
        <ol className="grid gap-5">
          {[
            ["Gate your group", "Join requests pass only for people with an active ME ID. Everyone else gets a link to Verify."],
            ["Hear your deploys", "Link your terminal once. Deploys, test runs and attestations report to you or your team."],
            ["Ask in the chat", "/meid, /doctor and /tx answer with the same data as the CLI."],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-4">
              <span className="mt-0.5 font-mono text-[12px] text-accent-text">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3 className="text-[18px] font-semibold tracking-[-0.01em]">{t}</h3>
                <p className="mt-1 max-w-[44ch] text-[15px] leading-relaxed text-muted">{d}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/docs/telegram" className="btn btn-primary">
            Add the bot
          </Link>
          <Link href="/signals" className="btn btn-quiet">
            Set up Signals
          </Link>
        </div>
      </div>

      <div className="order-1 flex justify-center lg:order-2">
        <div className="phone" role="img" aria-label="Telegram: the Shipyard bot approves a join request for a wallet with an ME ID, then posts a deploy report">
          <div className="phone-bar">
            <span className="grid size-8 place-items-center rounded-full bg-accent font-mono text-[12px] font-semibold text-[#0A1020]">ME</span>
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-semibold">ME Builders</span>
              <span className="block text-[11.5px] text-muted">group with Shipyard</span>
            </span>
          </div>
          <div className="phone-chat">
            <Bubble from="" time="" tone="sys">
              A new join request
            </Bubble>
            <Bubble from="Shipyard" time="09:41" tone="bot">
              <span className="font-mono text-[12px]">{shorten(HOLDER, 8, 5)}</span> has an active ME ID, level 2.
              <span className="mt-1.5 block font-medium text-success-text">Request approved</span>
            </Bubble>
            <Bubble from="" time="" tone="sys">
              In #deploys
            </Bubble>
            <Bubble from="Shipyard" time="09:44" tone="bot">
              Deployed <span className="font-medium">OneHumanOneVotePoll</span> to ME testnet.
              <span className="mt-1.5 flex items-center gap-1.5 font-mono text-[12px]">
                <span className="dot size-1.5 text-success" />
                tx {shorten(CONTRACTS.pollDeployTx, 6, 4)}
              </span>
            </Bubble>
          </div>
        </div>
      </div>
    </div>
  );
}
