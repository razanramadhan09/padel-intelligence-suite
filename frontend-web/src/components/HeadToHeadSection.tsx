"use client";

import { ArrowLeftRight } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  CourtTypeFilter,
  HeadToHeadResponse,
  PairOption,
} from "@/types/padel";

interface HeadToHeadSectionProps {
  pairs: PairOption[];
  selectedPairAKey: string;
  selectedPairBKey: string;
  onSelectPairA: (pairKey: string) => void;
  onSelectPairB: (pairKey: string) => void;
  onSwapPairs: () => void;
  courtTypeFilter: CourtTypeFilter;
  onResetCourtFilter: () => void;
  headToHead: HeadToHeadResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function HeadToHeadSection({
  pairs,
  selectedPairAKey,
  selectedPairBKey,
  onSelectPairA,
  onSelectPairB,
  onSwapPairs,
  courtTypeFilter,
  onResetCourtFilter,
  headToHead,
  loading,
  error,
  onRetry,
}: HeadToHeadSectionProps) {
  const chartRows =
    headToHead?.metric_comparison.map((item) => ({
      metric: item.label,
      pairA: item.pair_a_avg,
      pairB: item.pair_b_avg,
    })) ?? [];

  const seriesLeader: "A" | "B" | "tie" =
    !headToHead || headToHead.total_matches === 0
      ? "tie"
      : headToHead.pair_a_wins > headToHead.pair_b_wins
        ? "A"
        : headToHead.pair_b_wins > headToHead.pair_a_wins
          ? "B"
          : "tie";

  return (
    <section
      aria-labelledby="h2h-heading"
      className="border-b border-[#27272A] bg-[#121215]"
    >
      {/* Header & Pair Controls */}
      <div className="border-b border-[#27272A] p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
              Head-to-Head Telemetry
            </p>
            <h2
              id="h2h-heading"
              className="mt-0.5 text-base font-semibold tracking-tight text-[#FAFAFA]"
            >
              Pair Aggregate Comparison (
              {courtTypeFilter === "all"
                ? "All Courts"
                : courtTypeFilter === "indoor"
                  ? "Indoor"
                  : "Outdoor"}
              )
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <div>
              <label
                htmlFor="pair-a-select"
                className="block text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]"
              >
                Pair A (Court Blue)
              </label>
              <select
                id="pair-a-select"
                value={selectedPairAKey}
                onChange={(e) => onSelectPairA(e.target.value)}
                disabled={pairs.length === 0}
                className="mt-1 h-11 w-full rounded-md border border-[#71717A] bg-[#09090B] px-3 py-2 text-[13px] text-[#FAFAFA] hover:border-[#FAFAFA]"
              >
                {pairs.map((pair) => (
                  <option
                    key={pair.pair_key}
                    value={pair.pair_key}
                    disabled={pair.pair_key === selectedPairBKey}
                  >
                    {pair.label} ({pair.matches_played}m)
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={onSwapPairs}
              aria-label="Swap Pair A and Pair B"
              disabled={!selectedPairAKey || !selectedPairBKey}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-md border border-[#71717A] bg-[#09090B] px-3 text-xs font-medium text-[#FAFAFA] hover:border-[#FAFAFA] hover:bg-[#18181B]"
            >
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              <span className="sm:sr-only">Swap Pairs</span>
            </button>

            <div>
              <label
                htmlFor="pair-b-select"
                className="block text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]"
              >
                Pair B (Zinc Reference)
              </label>
              <select
                id="pair-b-select"
                value={selectedPairBKey}
                onChange={(e) => onSelectPairB(e.target.value)}
                disabled={pairs.length === 0}
                className="mt-1 h-11 w-full rounded-md border border-[#71717A] bg-[#09090B] px-3 py-2 text-[13px] text-[#FAFAFA] hover:border-[#FAFAFA]"
              >
                {pairs.map((pair) => (
                  <option
                    key={pair.pair_key}
                    value={pair.pair_key}
                    disabled={pair.pair_key === selectedPairAKey}
                  >
                    {pair.label} ({pair.matches_played}m)
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Loading / Error / Empty / Data Body */}
      {loading ? (
        <div className="p-5">
          <p className="text-sm text-[#A1A1AA]">
            Computing pair aggregate statistics from match telemetry...
          </p>
        </div>
      ) : error ? (
        <div className="p-5">
          <p className="text-sm text-[#FAFAFA]">
            Could not load Head-to-Head data: {error}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 min-h-[44px] rounded-md border border-[#71717A] bg-[#09090B] px-3.5 text-xs font-medium text-[#FAFAFA] hover:bg-[#18181B]"
          >
            Retry Comparison
          </button>
        </div>
      ) : !headToHead || headToHead.total_matches === 0 ? (
        <div className="p-5">
          <p className="text-sm font-medium text-[#FAFAFA]">
            No recorded head-to-head matches for this pair combination
            {courtTypeFilter !== "all" ? ` on ${courtTypeFilter} courts` : ""}.
          </p>
          <p className="mt-1 text-xs text-[#A1A1AA]">
            Select another active pair or broaden the court condition filter to inspect aggregate shot telemetry.
          </p>
          {courtTypeFilter !== "all" && (
            <button
              type="button"
              onClick={onResetCourtFilter}
              className="mt-3 min-h-[44px] rounded-md border border-[#0284C7] bg-[#09090B] px-3.5 text-xs font-medium text-[#FAFAFA] hover:bg-[#18181B]"
            >
              Show All Court Conditions
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 divide-y divide-[#27272A] xl:grid-cols-12 xl:divide-x xl:divide-y-0">
          {/* Left: Sharp BarChart Comparison */}
          <div className="min-w-0 p-4 sm:p-5 xl:col-span-7">
            {/* Series Record Banner */}
            <div className="grid grid-cols-1 gap-3 rounded-md border border-[#27272A] bg-[#09090B] p-3.5 sm:grid-cols-3 sm:items-center">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                  Pair A
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#FAFAFA]">
                  {headToHead.pair_a_label}
                </p>
                <p className="mt-1 font-mono text-xs tabular-nums text-[#A1A1AA]">
                  W/UE {headToHead.pair_a_stats.winner_error_ratio.toFixed(2)} | Net{" "}
                  {headToHead.pair_a_stats.net_win_pct.toFixed(1)}%
                </p>
              </div>

              <div className="sm:text-center">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                  Series Record ({headToHead.total_matches} Matches)
                </p>
                <p className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#FAFAFA]">
                  <span className={seriesLeader === "A" ? "text-[#A3E635]" : "text-[#FAFAFA]"}>
                    {headToHead.pair_a_wins}
                  </span>
                  <span className="mx-2 text-[#52525B]">-</span>
                  <span className={seriesLeader === "B" ? "text-[#A3E635]" : "text-[#FAFAFA]"}>
                    {headToHead.pair_b_wins}
                  </span>
                </p>
                <div
                  aria-hidden="true"
                  className="mt-2 flex h-1.5 w-full overflow-hidden rounded-xs bg-[#27272A]"
                >
                  <div
                    className="bg-[#0284C7]"
                    style={{ width: `${headToHead.pair_a_win_pct}%` }}
                  />
                  <div
                    className="bg-[#71717A]"
                    style={{ width: `${headToHead.pair_b_win_pct}%` }}
                  />
                </div>
              </div>

              <div className="sm:text-right">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                  Pair B
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#FAFAFA]">
                  {headToHead.pair_b_label}
                </p>
                <p className="mt-1 font-mono text-xs tabular-nums text-[#A1A1AA]">
                  W/UE {headToHead.pair_b_stats.winner_error_ratio.toFixed(2)} | Net{" "}
                  {headToHead.pair_b_stats.net_win_pct.toFixed(1)}%
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                Average Per Match: Winners, Unforced Errors, Smashes, Break Points Saved
              </p>
              <div className="flex items-center gap-4 text-[11px] text-[#A1A1AA]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#0284C7]" aria-hidden="true" />
                  {headToHead.pair_a_label}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#A1A1AA]" aria-hidden="true" />
                  {headToHead.pair_b_label}
                </span>
              </div>
            </div>

            <div className="mt-3 h-[250px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartRows}
                  margin={{ top: 10, right: 12, left: 0, bottom: 4 }}
                  barGap={6}
                >
                  <CartesianGrid
                    stroke="#27272A"
                    strokeDasharray="2 2"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="metric"
                    stroke="#A1A1AA"
                    tick={{ fill: "#A1A1AA", fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: "#27272A" }}
                  />
                  <YAxis
                    stroke="#A1A1AA"
                    tick={{ fill: "#A1A1AA", fontSize: 11, fontFamily: "var(--font-jetbrains-mono)" }}
                    tickLine={false}
                    axisLine={false}
                    width={40}
                  />
                  <Tooltip
                    cursor={{ fill: "#18181B", opacity: 0.6 }}
                    contentStyle={{
                      backgroundColor: "#18181B",
                      border: "1px solid #3F3F46",
                      borderRadius: "6px",
                      fontSize: "12px",
                      color: "#FAFAFA",
                    }}
                    formatter={(value: number, name: string) => [
                      `${Number(value).toFixed(2)} / match`,
                      name === "pairA" ? headToHead.pair_a_label : headToHead.pair_b_label,
                    ]}
                  />
                  <Bar
                    dataKey="pairA"
                    fill="#0284C7"
                    barSize={18}
                    radius={[2, 2, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="pairB"
                    fill="#A1A1AA"
                    barSize={18}
                    radius={[2, 2, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Right: Exact Telemetry Ledger */}
          <div className="min-w-0 p-4 sm:p-5 xl:col-span-5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
              Metric Breakdown (Per Match Avg / Series Total)
            </p>

            <div className="mt-3 divide-y divide-[#27272A] rounded-md border border-[#27272A] bg-[#09090B]">
              {headToHead.metric_comparison.map((row) => (
                <div key={row.metric_key} className="p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-[#FAFAFA]">
                      {row.label}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                      {row.better_direction === "higher" ? "Higher better" : "Lower better"}
                    </span>
                  </div>

                  <div className="mt-2 grid grid-cols-2 gap-3 font-mono text-xs tabular-nums">
                    <div className="rounded-md border border-[#27272A] bg-[#121215] px-2.5 py-2">
                      <p className="truncate text-[11px] text-[#A1A1AA]">
                        {headToHead.pair_a_label}
                      </p>
                      <div className="mt-1 flex items-baseline justify-between gap-2">
                        <span
                          className={`text-base font-semibold ${
                            row.leader === "A" ? "text-[#A3E635]" : "text-[#FAFAFA]"
                          }`}
                        >
                          {row.pair_a_avg.toFixed(1)}
                        </span>
                        <span className="text-[11px] text-[#A1A1AA]">
                          tot {row.pair_a_total}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-md border border-[#27272A] bg-[#121215] px-2.5 py-2">
                      <p className="truncate text-[11px] text-[#A1A1AA]">
                        {headToHead.pair_b_label}
                      </p>
                      <div className="mt-1 flex items-baseline justify-between gap-2">
                        <span
                          className={`text-base font-semibold ${
                            row.leader === "B" ? "text-[#A3E635]" : "text-[#FAFAFA]"
                          }`}
                        >
                          {row.pair_b_avg.toFixed(1)}
                        </span>
                        <span className="text-[11px] text-[#A1A1AA]">
                          tot {row.pair_b_total}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
