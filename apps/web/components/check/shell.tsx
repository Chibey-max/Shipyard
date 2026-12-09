import { CheckForm } from "./check-form";

/** The Check page frame: heading, the one large input, then whatever sits below. */
export function CheckShell({ initial, autoFocus, children }: { initial?: string; autoFocus?: boolean; children: React.ReactNode }) {
  return (
    <div className="container-x pb-10 pt-32 sm:pt-36">
      <div className="max-w-[860px]">
        <p className="eyebrow">
          <span className="eyebrow-index">Check</span>
          <span className="eyebrow-rule" />
          No wallet needed
        </p>
        <h1 className="page-title mt-5">Look up any wallet&apos;s ME ID.</h1>
        <p className="mt-4 max-w-[58ch] text-[16.5px] leading-relaxed text-muted">
          Read straight from ME Hub and the <code className="ident">MeIdRegistry</code> on ME testnet, with what a Rust or Solidity contract would see for it.
        </p>
        <div className="mt-8">
          <CheckForm initial={initial} autoFocus={autoFocus} />
        </div>
      </div>
      <div className="mt-6 grid gap-10">{children}</div>
    </div>
  );
}
