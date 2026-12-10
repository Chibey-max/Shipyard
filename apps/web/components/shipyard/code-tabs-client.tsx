"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

export function CodeTabsClient({ tabs, className }: { tabs: { label: string; code: string; title?: string; lang: string; body: React.ReactNode }[]; className?: string }) {
  const [value, setValue] = useState(tabs[0]?.label);
  const current = tabs.find((t) => t.label === value) ?? tabs[0];
  return (
    <Tabs value={value} onValueChange={setValue} className={cn("overflow-hidden rounded-[3px] border border-line bg-[var(--code-bg)]", className)}>
      <div className="flex h-12 items-center gap-2 border-b border-line pl-2 pr-1.5">
        <TabsList aria-label="Choose a version">
          {tabs.map((t) => (
            <TabsTrigger key={t.label} value={t.label}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {current?.title && <span className="ml-auto hidden truncate font-mono text-[12px] text-muted sm:block">{current.title}</span>}
        <CopyButton text={current?.code ?? ""} label="Copy the code" className={cn(!current?.title && "ml-auto", "sm:ml-1")} />
      </div>
      {tabs.map((t) => (
        <TabsContent key={t.label} value={t.label}>
          {t.body}
        </TabsContent>
      ))}
    </Tabs>
  );
}
