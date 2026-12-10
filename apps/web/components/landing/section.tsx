import { cn } from "@/lib/utils";

/** A landing section in the stage's language: a caption-style index (number, ruled label) beside an
 *  uppercase wide headline, then the content. */
export function Section({ id, index, eyebrow, title, sub, aside, className, children }: { id: string; index: number; eyebrow: string; title: React.ReactNode; sub?: React.ReactNode; aside?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn("yard-sec", className)}>
      <div className="container-x py-24 sm:py-32">
        <div className="yard-sec-head">
          <p className="yard-sec-index">
            <span className="num">{String(index).padStart(2, "0")}</span>
            <span className="lbl">{eyebrow}</span>
          </p>
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
            <div>
              <h2 id={`${id}-title`} className="yard-sec-title">
                {title}
              </h2>
              {sub && <p className="yard-sec-sub">{sub}</p>}
            </div>
            {aside}
          </div>
        </div>
        <div className="mt-14 sm:mt-16">{children}</div>
      </div>
    </section>
  );
}
