"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowIcon } from "@/components/icons";
import { CopyButton } from "@/components/shipyard/copy-button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Tabs as TabsPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

type Way = { id: string; label: string; kicker: string; line: React.ReactNode; href: string; title: string; code: string; body: React.ReactNode };

/** Four ways in: an index of the kits on the left, the code for the chosen one on the right. */
export function WaysInClient({ tabs }: { tabs: Way[] }) {
  const [value, setValue] = useState(tabs[0].id);
  const current = tabs.find((t) => t.id === value) ?? tabs[0];
  return (
    <Tabs value={value} onValueChange={setValue} orientation="vertical" className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-6">
      <TabsPrimitive.List aria-label="Ways to build on ME" className="grid gap-2 min-[30rem]:grid-cols-2 lg:grid-cols-1">
        {tabs.map((t, i) => (
          <TabsPrimitive.Trigger key={t.id} value={t.id} className="way group">
            <span className="flex items-baseline gap-3">
              <span className="font-mono text-[11px] text-muted group-data-[state=active]:text-accent-text">{String(i + 1).padStart(2, "0")}</span>
              <span className="text-[17px] font-semibold tracking-[-0.01em]">{t.label}</span>
              <span className="ml-auto font-mono text-[11px] uppercase tracking-[0.14em] text-muted">{t.kicker}</span>
            </span>
            <span className="way-line">{t.line}</span>
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>

      <div className="flex min-w-0 flex-col overflow-hidden rounded-[3px] border border-line bg-[var(--code-bg)]">
        <div className="flex h-12 items-center gap-2 border-b border-line pl-4 pr-1.5">
          <span className="truncate font-mono text-[12px] text-muted">{current.title}</span>
          <CopyButton text={current.code} label="Copy the code" className="ml-auto" />
        </div>
        {tabs.map((t) => (
          <TabsContent key={t.id} value={t.id} className="min-h-[210px] flex-1">
            {t.body}
          </TabsContent>
        ))}
        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
          <p className="truncate text-[13.5px] text-muted lg:hidden">{current.line}</p>
          <Link href={current.href} className={cn("link ml-auto inline-flex flex-none items-center gap-1.5 text-[14px] font-medium")}>
            Read the docs
            <ArrowIcon className="size-4" />
          </Link>
        </div>
      </div>
    </Tabs>
  );
}
