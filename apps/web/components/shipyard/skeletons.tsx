import { cn } from "@/lib/utils";

/** Skeletons take the shape of the card they stand in for. Never a spinner on its own. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("skel", className)} />;
}

export function CertificateSkeleton({ className }: { className?: string }) {
  return (
    <div aria-busy aria-label="Loading the certificate" className={cn("rounded-[3px] border border-line-strong bg-surface p-[7px]", className)}>
      <div className="relative rounded-[3px] border border-line px-5 pb-6 pt-5 sm:px-7">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="mt-2 h-2.5 w-56" />
        <Skeleton className="absolute right-4 top-4 size-[88px] rounded-full sm:right-5 sm:size-[116px]" />
        <Skeleton className="mt-8 h-7 w-[62%]" />
        <Skeleton className="mt-2 h-7 w-[40%]" />
        <Skeleton className="mt-4 h-3.5 w-[70%]" />
        <div className="mt-6 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className={cn("flex items-center justify-between gap-4 py-2", i === 0 && "sm:col-span-2")}>
              <Skeleton className="h-2.5 w-16" />
              <Skeleton className="h-7 w-[46%] rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function RowSkeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("flex items-center gap-4 rounded-[3px] border border-line bg-surface p-3", className)}>
      <Skeleton className="size-11 rounded-[3px]" />
      <div className="flex-1">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="mt-2 h-3 w-48" />
      </div>
    </div>
  );
}
