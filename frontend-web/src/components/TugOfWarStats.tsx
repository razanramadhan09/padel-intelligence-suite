"use client";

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
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 border-b border-[#27272A] pb-2.5 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 shrink-0 rounded-xs bg-[#0284C7]"
          />
          <span className="truncate font-semibold text-[#FAFAFA]">
            {leftTeamLabel}
          </span>
        </div>
        <div className="flex min-w-0 items-center gap-2 text-right">
          <span className="truncate font-semibold text-[#FAFAFA]">
            {rightTeamLabel}
          </span>
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 shrink-0 rounded-xs bg-[#A1A1AA]"
          />
        </div>
      </div>

      <div className="space-y-3.5">
        {rows.map((row) => {
          const total = Math.max(0.0001, Math.abs(row.leftValue) + Math.abs(row.rightValue));
          const leftPct = Math.max(4, Math.min(100, (Math.abs(row.leftValue) / total) * 100));
          const rightPct = Math.max(4, Math.min(100, (Math.abs(row.rightValue) / total) * 100));

          return (
            <div key={row.key} className="space-y-1.5">
              {/* Mobile/compact label row + desktop 5-column Tug-of-War */}
              <div className="grid grid-cols-[minmax(54px,auto)_1fr_minmax(112px,156px)_1fr_minmax(54px,auto)] items-center gap-2 sm:gap-3">
                <span
                  className={`font-mono text-xs font-semibold tabular-nums sm:text-[13px] ${
                    row.leader === "A" ? "text-[#A3E635]" : "text-[#FAFAFA]"
                  }`}
                >
                  {row.leftDisplay}
                </span>

                {/* Left bar: fills right-to-left toward center label */}
                <div
                  aria-hidden="true"
                  className="flex h-2 w-full justify-end overflow-hidden rounded-xs bg-[#18181B]"
                >
                  <div
                    className={`h-full rounded-xs ${
                      row.leader === "A" ? "bg-[#0284C7]" : "bg-[#0284C7]/65"
                    }`}
                    style={{ width: `${leftPct}%` }}
                  />
                </div>

                {/* Center Metric Label */}
                <div className="text-center">
                  <p className="text-[11px] font-medium text-[#FAFAFA] sm:text-xs">
                    {row.label}
                  </p>
                  {row.hint && (
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                      {row.hint}
                    </p>
                  )}
                </div>

                {/* Right bar: fills left-to-right away from center label */}
                <div
                  aria-hidden="true"
                  className="flex h-2 w-full justify-start overflow-hidden rounded-xs bg-[#18181B]"
                >
                  <div
                    className={`h-full rounded-xs ${
                      row.leader === "B" ? "bg-[#A1A1AA]" : "bg-[#52525B]"
                    }`}
                    style={{ width: `${rightPct}%` }}
                  />
                </div>

                <span
                  className={`text-right font-mono text-xs font-semibold tabular-nums sm:text-[13px] ${
                    row.leader === "B" ? "text-[#A3E635]" : "text-[#FAFAFA]"
                  }`}
                >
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
