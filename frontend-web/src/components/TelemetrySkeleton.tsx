"use client";

interface SkeletonProps {
  label: string;
}

export function ScoreboardSkeleton({ label }: SkeletonProps) {
  return (
    <div role="status" aria-live="polite" aria-label={label}>
      <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-[1fr_auto_1fr]">
        <div className="flex items-center gap-3.5 md:justify-end">
          <div className="space-y-2 md:text-right">
            <div className="h-3 w-24 rounded-xs bg-surface-elevated motion-safe:animate-pulse md:ml-auto" />
            <div className="h-5 w-40 rounded-xs bg-surface-elevated motion-safe:animate-pulse md:ml-auto" />
            <div className="h-3 w-32 rounded-xs bg-surface-elevated motion-safe:animate-pulse md:ml-auto" />
          </div>
          <div className="h-12 w-14 shrink-0 rounded-md border border-hairline bg-surface-elevated motion-safe:animate-pulse" />
        </div>

        <div className="flex flex-col items-center gap-2.5">
          <div className="h-10 w-32 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
          <div className="h-1.5 w-44 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
        </div>

        <div className="flex items-center gap-3.5">
          <div className="h-12 w-14 shrink-0 rounded-md border border-hairline bg-surface-elevated motion-safe:animate-pulse" />
          <div className="space-y-2">
            <div className="h-3 w-24 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
            <div className="h-5 w-40 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
            <div className="h-3 w-32 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
          </div>
        </div>
      </div>

      <div className="mt-5 flex justify-center border-t border-hairline pt-3">
        <div className="h-4 w-72 max-w-full rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
      </div>

      <span className="sr-only">{label}</span>
    </div>
  );
}

export function RowsSkeleton({
  rows = 6,
  edgeToEdge = false,
  label,
}: SkeletonProps & { rows?: number; edgeToEdge?: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={
        edgeToEdge
          ? "divide-y divide-hairline"
          : "divide-y divide-hairline rounded-md border border-hairline bg-canvas"
      }
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-3 sm:px-5"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="h-3.5 w-5 shrink-0 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
            <div className="h-8 w-8 shrink-0 rounded-md bg-surface-elevated motion-safe:animate-pulse" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="h-3.5 w-36 max-w-full rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
              <div className="h-3 w-48 max-w-full rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
            </div>
          </div>
          <div className="h-6 w-16 shrink-0 rounded-md bg-surface-elevated motion-safe:animate-pulse" />
        </div>
      ))}
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function TugOfWarSkeleton({
  rows = 5,
  label,
}: SkeletonProps & { rows?: number }) {
  return (
    <div role="status" aria-live="polite" aria-label={label} className="space-y-4">
      <div className="flex items-center justify-between border-b border-hairline pb-2.5">
        <div className="h-3.5 w-32 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
        <div className="h-3.5 w-32 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
      </div>
      <div className="space-y-3.5">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="space-y-1.5">
            <div className="flex items-center justify-between gap-3">
              <div className="h-3.5 w-12 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
              <div className="h-3.5 w-28 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
              <div className="h-3.5 w-12 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
            </div>
            <div className="h-2 w-full rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function SpecSheetSkeleton({ label }: SkeletonProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="grid grid-cols-1 gap-4 xl:grid-cols-12"
    >
      <div className="rounded-lg border border-hairline bg-surface p-4 sm:p-5 xl:col-span-7">
        <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3.5">
          <div className="h-5 w-52 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
          <div className="h-4 w-32 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
        </div>
        <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-[156px_1fr]">
          <div className="mx-auto h-[226px] w-[156px] rounded-md border border-hairline bg-canvas motion-safe:animate-pulse sm:w-full" />
          <div className="space-y-4">
            <div className="grid grid-cols-3 divide-x divide-hairline border-y border-hairline py-2.5">
              <div className="h-12 pr-3"><div className="h-full rounded-xs bg-surface-elevated motion-safe:animate-pulse" /></div>
              <div className="h-12 px-3"><div className="h-full rounded-xs bg-surface-elevated motion-safe:animate-pulse" /></div>
              <div className="h-12 pl-3"><div className="h-full rounded-xs bg-surface-elevated motion-safe:animate-pulse" /></div>
            </div>
            <div className="h-10 border-b border-hairline pb-3">
              <div className="h-full rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
            </div>
            <div className="space-y-2.5">
              <div className="h-6 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
              <div className="h-6 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
              <div className="h-6 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-hairline bg-surface p-4 sm:p-5 xl:col-span-5">
        <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3.5">
          <div className="h-5 w-48 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
          <div className="h-3.5 w-24 rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
        </div>
        <div className="mt-3 grid grid-cols-3 divide-x divide-hairline border-b border-hairline pb-3">
          <div className="h-10 pr-3"><div className="h-full rounded-xs bg-surface-elevated motion-safe:animate-pulse" /></div>
          <div className="h-10 px-3"><div className="h-full rounded-xs bg-surface-elevated motion-safe:animate-pulse" /></div>
          <div className="h-10 pl-3"><div className="h-full rounded-xs bg-surface-elevated motion-safe:animate-pulse" /></div>
        </div>
        <div className="mt-6 h-[240px] rounded-xs bg-surface-elevated motion-safe:animate-pulse" />
      </div>

      <span className="sr-only">{label}</span>
    </div>
  );
}
