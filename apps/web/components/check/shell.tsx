import { CheckRoom } from "@/components/deck/check-room";
import { CheckForm } from "./check-form";

/** The Check page frame, over the lookout: heading, the one large input, then whatever sits below. */
export function CheckShell({ initial, autoFocus, children }: { initial?: string; autoFocus?: boolean; children: React.ReactNode }) {
  return (
    <CheckRoom>
      <div className="ck-wrap">
        <header className="ck-head">
          <p className="dd-eyebrow">
            <span className="dd-num" aria-hidden>
              三
            </span>
            <span className="dd-lbl">
              <span className="dd-n">Check</span>The lookout, no wallet needed
            </span>
          </p>
          <h1 className="dd-title">Look up any wallet&apos;s ME ID.</h1>
          <p className="dd-sub">
            <span className="dd-ink">
              Read straight from ME Hub and the <code className="ident">MeIdRegistry</code> on ME testnet, with what a Rust or Solidity contract would see for it.
            </span>
          </p>
        </header>
        <div className="ck-form">
          <CheckForm initial={initial} autoFocus={autoFocus} />
        </div>
        <div className="ck-body grid gap-10">{children}</div>
      </div>
    </CheckRoom>
  );
}
