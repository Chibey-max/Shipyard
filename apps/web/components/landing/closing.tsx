/* eslint-disable @next/next/no-img-element -- the art is served by the design's image proxy */
import Link from "next/link";
import { CopyButton } from "@/components/shipyard/copy-button";
import { FORGE } from "@/lib/forge";
import { GET_STARTED } from "@/lib/site";

const INSTALL = "npx create-me-dapp my-dao";

/** The closing call, back in the courtyard. Always dark: it sits on the art. */
export function Closing() {
  return (
    <section aria-labelledby="closing-title" className="closing" data-theme="dark">
      <img className="closing-art" src={FORGE.s2} alt="" loading="lazy" decoding="async" />
      <div aria-hidden className="closing-shade" />
      <div className="container-x relative flex min-h-[min(88svh,860px)] flex-col items-center justify-center py-28 text-center">
        <p className="yard-sec-index justify-center">
          <span className="num">09</span>
          <span className="lbl">From keel to launch</span>
        </p>
        <h2 id="closing-title" className="closing-title">
          Lay your keel.
        </h2>
        <p className="mx-auto mt-6 max-w-[44ch] text-[17px] leading-relaxed text-text/85">One command gives you an ME testnet project with ME ID checks, tests and network settings already in place.</p>
        <div className="mx-auto mt-9 inline-flex h-12 max-w-full items-center gap-3 border border-line-strong bg-[#121110]/70 pl-5 pr-1.5 font-mono text-[14px]">
          <span className="select-none text-accent-text">$</span>
          <span className="truncate">{INSTALL}</span>
          <CopyButton text={INSTALL} label="Copy the install command" />
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link href={GET_STARTED} className="btn btn-primary">
            Get started
          </Link>
          <Link href="/docs" className="btn btn-quiet bg-[#121110]/40">
            Read the docs
          </Link>
        </div>
      </div>
    </section>
  );
}
