import type { Metadata } from "next";
import Link from "next/link";
import { HarbourBand, HarbourFonts, HarbourMotion } from "@/components/docs/harbour";
import { CopyButton } from "@/components/shipyard/copy-button";
import { CodeBlock } from "@/components/shipyard/code-block";
import { NpmMark } from "@/components/shipyard/npm-mark";
import { TemplateGallery, type RenderedCode } from "@/components/templates/gallery";
import { TEMPLATES, scaffoldCommand } from "@/lib/templates";
import "../docs.css";

export const metadata: Metadata = {
  title: "Templates",
  description: "Four ME Network contracts with ME ID wired in, in Rust and Solidity, each tested and live on ME testnet. Start one with npx create-me-dapp.",
};

const START = "npx create-me-dapp my-app";

/** The blocks that rise into place as the page is scrolled: the filter, the four hull plates, the closing words. */
const REVEAL = ".tpl-body [role=radiogroup], .tpl-grid > li, .tpl-close-in > *";

/**
 * The templates as the keel slip: the yard's keel under construction behind the title, the four contracts as hull
 * plates on the slip, and the pier at the end, where the one command starts any of them.
 */
export default function TemplatesPage() {
  const code: RenderedCode = {};
  for (const t of TEMPLATES) {
    for (const v of t.variants) {
      code[`${t.id}:${v.lang}`] = {
        preview: <CodeBlock lang={v.lang === "rust" ? "rust" : "solidity"} title={v.previewFile} code={v.preview} />,
        commands: (
          <CodeBlock lang="bash" code={`${scaffoldCommand(t.id, v.lang)}\ncd my-app\nshipyard test\n${v.deploy}`} />
        ),
      };
    }
  }

  return (
    <div className="hb-page tpl-page">
      <HarbourFonts />
      <HarbourMotion selector={REVEAL} />

      <HarbourBand still="keel" className="tpl-hero hb-on-art">
        <div className="tpl-hero-in container-x">
          <p className="hb-eyebrow">
            <span className="hb-seal" aria-hidden>
              龍
            </span>
            <span className="hb-lbl">
              <span>TPL</span>
              Templates, from the keel slip
            </span>
          </p>
          <h1 className="page-title hb-title">Contracts that check ME ID</h1>
          <p className="hb-lead">
            <span className="hb-ink">
              Four contracts in Rust and Solidity, each with its tests, pinned toolchains and ME testnet settings. Every one is deployed on testnet, and{" "}
              <code>shipyard verify</code> checks them.
            </span>
          </p>
          <div className="tpl-hero-cta">
            <span className="tpl-install">
              <span aria-hidden>$</span>
              <span>{START}</span>
              <CopyButton text={START} label="Copy the create-me-dapp command" />
            </span>
            <NpmMark pkg="create-me-dapp" className="tpl-npm" />
            <a href="#templates" className="tpl-scroll">
              See all four
              <svg viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M8 3v10M4 9l4 4 4-4" />
              </svg>
            </a>
          </div>
        </div>
      </HarbourBand>

      <div id="templates" className="tpl-body container-x scroll-mt-24">
        <TemplateGallery templates={TEMPLATES} code={code} />
      </div>

      <HarbourBand still="open" className="tpl-close hb-on-art">
        <div className="tpl-close-in container-x">
          <p className="hb-eyebrow">
            <span className="hb-seal" aria-hidden>
              船
            </span>
            <span className="hb-lbl">
              <span>Launch</span>
              Not sure which?
            </span>
          </p>
          <h2 className="page-title hb-title">Let it ask you.</h2>
          <p className="hb-lead">
            <span className="hb-ink">
              Run it with no flags and it asks for a language and a template. Every option is on the{" "}
              <Link href="/docs/templates" className="docs-link">
                templates docs
              </Link>
              .
            </span>
          </p>
          <div className="tpl-close-code">
            <CodeBlock lang="bash" code={START} npm="create-me-dapp" />
          </div>
        </div>
      </HarbourBand>
    </div>
  );
}
