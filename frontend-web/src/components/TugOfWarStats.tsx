"use client";

import { Check } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export interface TugOfWarRow {
  key: string;
  label: string;
  leftValue: number;
  rightValue: number;
  leftDisplay: string;
  rightDisplay: string;
  leader: "A" | "B" | "tie";
  hint?: string;
}

interface TugOfWarStatsProps {
  leftTeamLabel: string;
  rightTeamLabel: string;
  rows: TugOfWarRow[];
}

export function TugOfWarStats({
  leftTeamLabel,
  rightTeamLabel,
  rows,
}: TugOfWarStatsProps) {
  const { t } = useLanguage();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 border-b border-hairline pb-2.5 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 shrink-0 rounded-sm bg-court"
          />
          <span className="truncate font-semibold text-ink">
            {leftTeamLabel}
          </span>
        </div>
        <div className="flex min-w-0 items-center gap-2 text-right">
          <span className="truncate font-semibold text-ink">
            {rightTeamLabel}
          </span>
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 shrink-0 rounded-sm bg-ink-muted"
          />
        </div>
      </div>

      <div className="space-y-4 sm:space-y-3.5">
        {rows.map((row) => {
          const total = Math.max(
            0.0001,
            Math.abs(row.leftValue) + Math.abs(row.rightValue),
          );
          const leftPct = Math.max(
            4,
            Math.min(100, (Math.abs(row.leftValue) / total) * 100),
          );
          const rightPct = Math.max(
            4,
            Math.min(100, (Math.abs(row.rightValue) / total) * 100),
          );

          const leftBarColor =
            row.leader === "A" ? "bg-court" : "bg-court/80";
          const rightBarColor =
            row.leader === "B" ? "bg-ink-muted" : "bg-control";

          return (
            <div key={row.key}>
              {/* Mobile (< sm): Stacked 2-row layout for generous bar width */}
              <div className="space-y-1.5 sm:hidden">
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 font-mono text-xs font-semibold tabular-nums ${
                      row.leader === "A" ? "text-volt" : "text-ink"
                    }`}
                  >
                    {row.leftDisplay}
                    {row.leader === "A" && (
                      <>
                        <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="sr-only">{t.common.leaderSr}</span>
                      </>
                    )}
                  </span>
                  <div className="min-w-0 text-center">
                    <p className="truncate text-xs font-medium text-ink">
                      {row.label}
                    </p>
                    {row.hint && (
                      <p className="font-mono text-[0.6875rem] uppercase tracking-wider text-ink-muted">
                        {row.hint}
                      </p>
                    )}
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center justify-end gap-1 text-right font-mono text-xs font-semibold tabular-nums ${
                      row.leader === "B" ? "text-volt" : "text-ink"
                    }`}
                  >
                    {row.leader === "B" && (
                      <>
                        <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="sr-only">{t.common.leaderSr}</span>
                      </>
                    )}
                    {row.rightDisplay}
                  </span>
                </div>

                <div
                  aria-hidden="true"
                  className="grid grid-cols-2 gap-1.5"
                >
                  <div
                    data-bar-track
                    className="flex h-2 w-full justify-end overflow-hidden rounded-sm bg-canvas"
                  >
                    <div
                      data-bar-fill
                      className={`h-full rounded-sm ${leftBarColor}`}
                      style={{ width: `${leftPct}%` }}
                    />
                  </div>
                  <div
                    data-bar-track
                    className="flex h-2 w-full justify-start overflow-hidden rounded-sm bg-canvas"
                  >
                    <div
                      data-bar-fill
                      className={`h-full rounded-sm ${rightBarColor}`}
                      style={{ width: `${rightPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Tablet & Desktop (>= sm): 5-column mirrored broadcast layout */}
              <div className="hidden sm:grid sm:grid-cols-[minmax(64px,auto)_1fr_minmax(130px,170px)_1fr_minmax(64px,auto)] sm:items-center sm:gap-3">
                <span
                  className={`inline-flex items-center gap-1 font-mono text-sm font-semibold tabular-nums ${
                    row.leader === "A" ? "text-volt" : "text-ink"
                  }`}
                >
                  {row.leftDisplay}
                  {row.leader === "A" && (
                    <>
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="sr-only">{t.common.leaderSr}</span>
                    </>
                  )}
                </span>

                <div
                  aria-hidden="true"
                  data-bar-track
                  className="flex h-2 w-full justify-end overflow-hidden rounded-sm bg-canvas"
                >
                  <div
                    data-bar-fill
                    className={`h-full rounded-sm ${leftBarColor}`}
                    style={{ width: `${leftPct}%` }}
                  />
                </div>

                <div className="text-center">
                  <p className="text-xs font-medium text-ink">
                    {row.label}
                  </p>
                  {row.hint && (
                    <p className="font-mono text-[0.6875rem] uppercase tracking-wider text-ink-muted">
                      {row.hint}
                    </p>
                  )}
                </div>

                <div
                  aria-hidden="true"
                  data-bar-track
                  className="flex h-2 w-full justify-start overflow-hidden rounded-sm bg-canvas"
                >
                  <div
                    data-bar-fill
                    className={`h-full rounded-sm ${rightBarColor}`}
                    style={{ width: `${rightPct}%` }}
                  />
                </div>

                <span
                  className={`inline-flex items-center justify-end gap-1 text-right font-mono text-sm font-semibold tabular-nums ${
                    row.leader === "B" ? "text-volt" : "text-ink"
                  }`}
                >
                  {row.leader === "B" && (
                    <>
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="sr-only">{t.common.leaderSr}</span>
                    </>
                  )}
                  {row.rightDisplay}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
