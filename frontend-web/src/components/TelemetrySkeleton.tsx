"use client";

interface SkeletonProps {
  label: string;
}

export function ScoreboardSkeleton({ label }: SkeletonProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="min-h-[146px]"
    >
      <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[1fr_auto_1fr]">
        <div className="space-y-2 text-center md:text-right">
          <div className="mx-auto h-3 w-24 rounded-sm bg-surface-elevated motion-safe:animate-pulse md:ml-auto md:mr-0" />
          <div className="mx-auto h-5 w-44 rounded-sm bg-surface-elevated motion-safe:animate-pulse md:ml-auto md:mr-0" />
          <div className="mx-auto h-3 w-32 rounded-sm bg-surface-elevated motion-safe:animate-pulse md:ml-auto md:mr-0" />
        </div>

        <div className="flex flex-col items-center gap-2.5">
          <div className="h-11 w-32 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
          <div className="h-1.5 w-44 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
        </div>

        <div className="space-y-2 text-center md:text-left">
          <div className="mx-auto h-3 w-24 rounded-sm bg-surface-elevated motion-safe:animate-pulse md:mx-0" />
          <div className="mx-auto h-5 w-44 rounded-sm bg-surface-elevated motion-safe:animate-pulse md:mx-0" />
          <div className="mx-auto h-3 w-32 rounded-sm bg-surface-elevated motion-safe:animate-pulse md:mx-0" />
        </div>
      </div>

      <div className="mt-5 flex justify-center border-t border-hairline pt-3.5">
        <div className="h-4 w-72 max-w-full rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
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
      className="divide-y divide-hairline"
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className={`flex min-h-[56px] items-center justify-between gap-3 py-3 ${
            edgeToEdge ? "px-4 sm:px-5" : "px-1"
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="h-3.5 w-6 shrink-0 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="h-3.5 w-36 max-w-full rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
              <div className="h-3 w-48 max-w-full rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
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
  rows = 6,
  label,
}: SkeletonProps & { rows?: number }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="min-h-[260px] space-y-4"
    >
      <div className="flex items-center justify-between border-b border-hairline pb-2.5">
        <div className="h-3.5 w-32 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
        <div className="h-3.5 w-32 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
      </div>
      <div className="space-y-3.5">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="space-y-1.5">
            <div className="flex items-center justify-between gap-3">
              <div className="h-3.5 w-12 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
              <div className="h-3.5 w-28 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
              <div className="h-3.5 w-12 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
            </div>
            <div className="h-2 w-full rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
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
      className="h-full rounded-lg border border-hairline bg-surface p-4 sm:p-5 lg:p-6"
    >
      <div className="flex items-center justify-between gap-2 border-b border-hairline pb-4">
        <div className="h-5 w-52 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
        <div className="h-6 w-36 rounded-md bg-surface-elevated motion-safe:animate-pulse" />
      </div>

      {/* 3 Full-Width Hairline-Divided Spec Strip */}
      <div className="grid grid-cols-1 divide-y divide-hairline border-b border-hairline sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="space-y-2 py-3.5 sm:pr-4">
          <div className="h-3 w-20 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
          <div className="h-6 w-28 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
        </div>
        <div className="space-y-2 py-3.5 sm:px-4">
          <div className="h-3 w-20 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
          <div className="h-6 w-28 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
        </div>
        <div className="space-y-2 py-3.5 sm:pl-4">
          <div className="h-3 w-24 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
          <div className="h-6 w-32 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
        </div>
      </div>

      {/* Balanced Diagram + Materials/Ratings Split */}
      <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-[196px_minmax(0,1fr)]">
        <div className="h-[244px] rounded-md border border-hairline bg-canvas motion-safe:animate-pulse" />
        <div className="flex flex-col justify-between gap-4">
          <div className="divide-y divide-hairline border-y border-hairline">
            <div className="h-10 py-2.5">
              <div className="h-4 w-full rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
            </div>
            <div className="h-10 py-2.5">
              <div className="h-4 w-full rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
            </div>
            <div className="h-10 py-2.5">
              <div className="h-4 w-full rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
            </div>
          </div>
          <div className="space-y-3">
            <div className="h-6 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
            <div className="h-6 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
            <div className="h-6 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
          </div>
        </div>
      </div>

      <div className="mt-5 space-y-2 border-t border-hairline pt-4">
        <div className="h-4 w-4/5 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
        <div className="h-4 w-2/3 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
      </div>

      <span className="sr-only">{label}</span>
    </div>
  );
}
