import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "@/components/shipyard/code-block";
import { TemplateGallery, type RenderedCode } from "@/components/templates/gallery";
import { TEMPLATES, scaffoldCommand } from "@/lib/templates";
import "../docs.css";

export const metadata: Metadata = {
  title: "Templates",
  description: "Four ME Network contracts with ME ID wired in, in Rust and Solidity, each tested and live on ME testnet. Start one with npx create-me-dapp.",
};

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
    <div className="container-x pb-24 pt-32 sm:pt-36">
      <header className="max-w-[760px]">
        <p className="eyebrow">
          <span className="eyebrow-index">TPL</span>
          <span className="eyebrow-rule" />
          Templates
        </p>
        <h1 className="page-title mt-5">Contracts that check ME ID</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-muted">
          Four contracts in Rust and Solidity, each with its tests, pinned toolchains and ME testnet settings. Every one is deployed on testnet, and{" "}
          <code className="font-mono text-[15px] text-text">shipyard verify</code> checks them.
        </p>
      </header>

      <TemplateGallery templates={TEMPLATES} code={code} />

      <section className="mt-16 max-w-[760px]">
        <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Not sure which?</h2>
        <p className="mt-2 text-[15.5px] leading-relaxed text-muted">
          Run it with no flags and it asks for a language and a template. Every option is on the{" "}
          <Link href="/docs/templates" className="docs-link">
            templates docs
          </Link>
          .
        </p>
        <div className="mt-5">
          <CodeBlock lang="bash" code="npx create-me-dapp my-app" />
        </div>
      </section>
    </div>
  );
}
