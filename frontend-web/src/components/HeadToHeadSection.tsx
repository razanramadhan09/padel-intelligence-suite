"use client";

import { useState } from "react";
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
import { TelemetrySelect } from "@/components/TelemetrySelect";
import {
  ScoreboardSkeleton,
  TugOfWarSkeleton,
} from "@/components/TelemetrySkeleton";
import { TugOfWarStats, type TugOfWarRow } from "@/components/TugOfWarStats";
import type {
  CourtTypeFilter,
  HeadToHeadResponse,
  PairOption,
} from "@/types/padel";

interface BroadcastScoreboardProps {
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

function getPairMonogram(leftShort: string, rightShort: string): string {
  const token = (s: string) => {
    const parts = s.replace(/\./g, "").trim().split(/\s+/);
    const last = parts[parts.length - 1] ?? s;
    return last.slice(0, 2).toUpperCase();
  };
  return `${token(leftShort)}/${token(rightShort)}`;
}

export function HeadToHeadScoreboardCard({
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
}: BroadcastScoreboardProps) {
  const seriesLeader: "A" | "B" | "tie" =
    !headToHead || headToHead.total_matches === 0
      ? "tie"
      : headToHead.pair_a_wins > headToHead.pair_b_wins
        ? "A"
        : headToHead.pair_b_wins > headToHead.pair_a_wins
          ? "B"
          : "tie";

  const latestMeeting = headToHead?.meetings?.[0] ?? null;
  const courtLabel =
    courtTypeFilter === "all"
      ? "All Courts"
      : courtTypeFilter === "indoor"
        ? "Indoor"
        : "Outdoor";

  return (
    <section
      aria-labelledby="h2h-scoreboard-heading"
      className="rounded-lg border border-hairline bg-surface"
    >
      {/* Top Bar: Title + Pair Selectors */}
      <div className="border-b border-hairline p-4 sm:p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0 xl:shrink-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Featured Duel / Broadcast Telemetry
            </p>
            <h2
              id="h2h-scoreboard-heading"
              className="mt-0.5 text-base font-semibold tracking-tight text-ink xl:whitespace-nowrap"
            >
              Head-to-Head Scoreboard ({courtLabel})
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-end xl:w-[500px] xl:shrink-0">
            <div className="min-w-0">
              <label
                htmlFor="pair-a-select"
                className="block text-[11px] font-medium uppercase tracking-wider text-court-bright"
              >
                Pair A (Court Blue)
              </label>
              <div className="mt-1">
                <TelemetrySelect
                  id="pair-a-select"
                  value={selectedPairAKey}
                  onChange={(e) => onSelectPairA(e.target.value)}
                  disabled={pairs.length === 0}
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
                </TelemetrySelect>
              </div>
            </div>

            <button
              type="button"
              onClick={onSwapPairs}
              aria-label="Swap Pair A and Pair B"
              disabled={!selectedPairAKey || !selectedPairBKey}
              className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-md border border-control bg-canvas px-3 text-xs font-medium text-ink transition-colors duration-150 enabled:hover:border-ink enabled:hover:bg-surface-elevated enabled:active:bg-hairline disabled:opacity-60"
            >
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              <span className="sm:sr-only">Swap Pairs</span>
            </button>

            <div className="min-w-0">
              <label
                htmlFor="pair-b-select"
                className="block text-[11px] font-medium uppercase tracking-wider text-ink-muted"
              >
                Pair B (Zinc Reference)
              </label>
              <div className="mt-1">
                <TelemetrySelect
                  id="pair-b-select"
                  value={selectedPairBKey}
                  onChange={(e) => onSelectPairB(e.target.value)}
                  disabled={pairs.length === 0}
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
                </TelemetrySelect>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Broadcast Scoreboard Panel Body */}
      <div className="p-4 sm:p-5">
        {loading ? (
          <ScoreboardSkeleton label="Computing pair aggregate statistics from match telemetry" />
        ) : error ? (
          <div role="alert" className="rounded-md border border-error/60 bg-canvas p-4">
            <p className="text-sm text-error">
              Could not load Head-to-Head data: {error}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 min-h-[44px] rounded-md border border-control bg-surface px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
            >
              Retry Comparison
            </button>
          </div>
        ) : !headToHead || headToHead.total_matches === 0 ? (
          <div className="rounded-md border border-hairline bg-canvas p-4">
            <p className="text-sm font-medium text-ink">
              No recorded head-to-head matches for this pair combination
              {courtTypeFilter !== "all" ? ` on ${courtTypeFilter} courts` : ""}.
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Select another active pair or broaden the court condition filter to inspect broadcast scores and match stats.
            </p>
            {courtTypeFilter !== "all" && (
              <button
                type="button"
                onClick={onResetCourtFilter}
                className="mt-3 min-h-[44px] rounded-md border border-court bg-surface px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-surface-elevated active:bg-hairline"
              >
                Show All Court Conditions
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-md border border-hairline bg-canvas p-4 sm:p-6">
            {/* Top Metadata Line */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3 font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              <span>Premier Padel / FIP H2H Series</span>
              <span className="tabular-nums">
                {headToHead.total_matches} Recorded{" "}
                {headToHead.total_matches === 1 ? "Match" : "Matches"} · {courtLabel}
              </span>
            </div>

            {/* 3-Column Pro Broadcast Scoreboard */}
            <div className="mt-5 grid grid-cols-1 items-center gap-5 md:grid-cols-[1fr_auto_1fr]">
              {/* Pair A */}
              <div className="flex items-center gap-3.5 md:justify-end md:text-right">
                <div className="order-2 min-w-0 md:order-1">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-court-bright">
                    Pair A · {headToHead.pair_a_win_pct.toFixed(1)}% Win
                  </p>
                  <p className="mt-0.5 truncate text-base font-semibold tracking-tight text-ink sm:text-lg">
                    {headToHead.pair_a_label}
                  </p>
                  <p className="mt-1 font-mono text-xs tabular-nums text-ink-muted">
                    W/UE {headToHead.pair_a_stats.winner_error_ratio.toFixed(2)} · Net{" "}
                    {headToHead.pair_a_stats.net_win_pct.toFixed(1)}%
                  </p>
                </div>
                <div
                  aria-hidden="true"
                  className="order-1 flex h-12 w-14 shrink-0 items-center justify-center rounded-md border border-court bg-surface font-mono text-xs font-semibold tracking-tight text-court-bright md:order-2"
                >
                  {getPairMonogram(
                    headToHead.pair_a_left.short_name,
                    headToHead.pair_a_right.short_name,
                  )}
                </div>
              </div>

              {/* Center Big Score */}
              <div className="flex flex-col items-center justify-center px-2 text-center">
                <p className="font-mono text-4xl font-semibold tracking-tight tabular-nums text-ink sm:text-5xl">
                  <span className={seriesLeader === "A" ? "text-volt" : "text-ink"}>
                    {headToHead.pair_a_wins}
                  </span>
                  <span aria-hidden="true" className="mx-3 text-ink-muted">-</span>
                  <span className={seriesLeader === "B" ? "text-volt" : "text-ink"}>
                    {headToHead.pair_b_wins}
                  </span>
                </p>
                <div
                  aria-hidden="true"
                  className="mt-3 flex h-1.5 w-44 overflow-hidden rounded-xs bg-hairline"
                >
                  <div
                    className="bg-court"
                    style={{ width: `${headToHead.pair_a_win_pct}%` }}
                  />
                  <div
                    className="bg-control"
                    style={{ width: `${headToHead.pair_b_win_pct}%` }}
                  />
                </div>
              </div>

              {/* Pair B */}
              <div className="flex items-center gap-3.5">
                <div
                  aria-hidden="true"
                  className="flex h-12 w-14 shrink-0 items-center justify-center rounded-md border border-divider-muted bg-surface font-mono text-xs font-semibold tracking-tight text-ink"
                >
                  {getPairMonogram(
                    headToHead.pair_b_left.short_name,
                    headToHead.pair_b_right.short_name,
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    Pair B · {headToHead.pair_b_win_pct.toFixed(1)}% Win
                  </p>
                  <p className="mt-0.5 truncate text-base font-semibold tracking-tight text-ink sm:text-lg">
                    {headToHead.pair_b_label}
                  </p>
                  <p className="mt-1 font-mono text-xs tabular-nums text-ink-muted">
                    W/UE {headToHead.pair_b_stats.winner_error_ratio.toFixed(2)} · Net{" "}
                    {headToHead.pair_b_stats.net_win_pct.toFixed(1)}%
                  </p>
                </div>
              </div>
            </div>

            {/* Latest Meeting Footer Strip */}
            {latestMeeting && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-hairline pt-3 font-mono text-xs tabular-nums text-ink-muted">
                <span>
                  Latest: <strong className="font-semibold text-ink">{latestMeeting.tournament_name}</strong> ({latestMeeting.round_name})
                </span>
                <span>{latestMeeting.match_date}</span>
                <span className="font-semibold text-ink">{latestMeeting.score}</span>
                <span className="uppercase">{latestMeeting.court_type}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

interface HeadToHeadMatchStatsCardProps {
  headToHead: HeadToHeadResponse | null;
  loading: boolean;
}

export function HeadToHeadMatchStatsCard({
  headToHead,
  loading,
}: HeadToHeadMatchStatsCardProps) {
  const [statScope, setStatScope] = useState<"avg" | "total">("avg");
  const [viewMode, setViewMode] = useState<"tug" | "chart">("tug");

  const tugRows: TugOfWarRow[] = headToHead
    ? [
        ...headToHead.metric_comparison.map((m) => ({
          key: m.metric_key,
          label: m.label,
          leftValue: statScope === "avg" ? m.pair_a_avg : m.pair_a_total,
          rightValue: statScope === "avg" ? m.pair_b_avg : m.pair_b_total,
          leftDisplay:
            statScope === "avg" ? m.pair_a_avg.toFixed(1) : String(m.pair_a_total),
          rightDisplay:
            statScope === "avg" ? m.pair_b_avg.toFixed(1) : String(m.pair_b_total),
          leader: m.leader,
          hint: m.better_direction === "lower" ? "Lower better" : undefined,
        })),
        {
          key: "net_win_pct",
          label: "Net Dominance",
          leftValue: headToHead.pair_a_stats.net_win_pct,
          rightValue: headToHead.pair_b_stats.net_win_pct,
          leftDisplay: `${headToHead.pair_a_stats.net_win_pct.toFixed(1)}%`,
          rightDisplay: `${headToHead.pair_b_stats.net_win_pct.toFixed(1)}%`,
          leader:
            headToHead.pair_a_stats.net_win_pct === headToHead.pair_b_stats.net_win_pct
              ? "tie"
              : headToHead.pair_a_stats.net_win_pct > headToHead.pair_b_stats.net_win_pct
                ? "A"
                : "B",
        },
        {
          key: "winner_error_ratio",
          label: "Winner / UE Ratio",
          leftValue: headToHead.pair_a_stats.winner_error_ratio,
          rightValue: headToHead.pair_b_stats.winner_error_ratio,
          leftDisplay: headToHead.pair_a_stats.winner_error_ratio.toFixed(2),
          rightDisplay: headToHead.pair_b_stats.winner_error_ratio.toFixed(2),
          leader:
            headToHead.pair_a_stats.winner_error_ratio ===
            headToHead.pair_b_stats.winner_error_ratio
              ? "tie"
              : headToHead.pair_a_stats.winner_error_ratio >
                  headToHead.pair_b_stats.winner_error_ratio
                ? "A"
                : "B",
        },
      ]
    : [];

  const chartRows =
    headToHead?.metric_comparison.map((item) => ({
      metric: item.label,
      pairA: statScope === "avg" ? item.pair_a_avg : item.pair_a_total,
      pairB: statScope === "avg" ? item.pair_b_avg : item.pair_b_total,
    })) ?? [];

  return (
    <section
      aria-labelledby="match-stats-tug-heading"
      className="rounded-lg border border-hairline bg-surface p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3 border-b border-hairline pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
            Head-to-Head Shot Telemetry
          </p>
          <h2
            id="match-stats-tug-heading"
            className="mt-0.5 text-base font-semibold tracking-tight text-ink"
          >
            Match Stats Comparison
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-control bg-canvas p-0.5">
            {(
              [
                { value: "avg", label: "Per Match" },
                { value: "total", label: "Series Total" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatScope(opt.value)}
                aria-pressed={statScope === opt.value}
                className={`min-h-[44px] rounded-xs px-3 text-xs font-medium transition-colors duration-150 sm:min-h-[40px] ${
                  statScope === opt.value
                    ? "bg-court font-semibold text-canvas hover:bg-court-bright active:bg-court-bright"
                    : "text-ink-muted hover:text-ink active:bg-surface-elevated"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-md border border-control bg-canvas p-0.5">
            {(
              [
                { value: "tug", label: "Tug-of-War" },
                { value: "chart", label: "Bar Chart" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setViewMode(opt.value)}
                aria-pressed={viewMode === opt.value}
                className={`min-h-[44px] rounded-xs px-3 text-xs font-medium transition-colors duration-150 sm:min-h-[40px] ${
                  viewMode === opt.value
                    ? "bg-court font-semibold text-canvas hover:bg-court-bright active:bg-court-bright"
                    : "text-ink-muted hover:text-ink active:bg-surface-elevated"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4">
        {loading ? (
          <TugOfWarSkeleton rows={6} label="Loading head-to-head match statistics" />
        ) : !headToHead || headToHead.total_matches === 0 ? (
          <p className="text-sm text-ink-muted">
            Select two pairs with recorded meetings above to compare Winners, Unforced Errors, Smashes, and Break Points Saved.
          </p>
        ) : viewMode === "tug" ? (
          <TugOfWarStats
            leftTeamLabel={headToHead.pair_a_label}
            rightTeamLabel={headToHead.pair_b_label}
            rows={tugRows}
          />
        ) : (
          <div className="h-[260px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartRows}
                margin={{ top: 10, right: 12, left: 0, bottom: 4 }}
                barGap={6}
              >
                <CartesianGrid
                  stroke="var(--border-hairline)"
                  strokeDasharray="2 2"
                  vertical={false}
                />
                <XAxis
                  dataKey="metric"
                  stroke="var(--text-secondary)"
                  tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: "var(--border-hairline)" }}
                />
                <YAxis
                  stroke="var(--text-secondary)"
                  tick={{
                    fill: "var(--text-secondary)",
                    fontSize: 11,
                    fontFamily: "var(--font-jetbrains-mono)",
                  }}
                  tickLine={false}
                  axisLine={false}
                  width={42}
                />
                <Tooltip
                  cursor={{ fill: "var(--surface-elevated)", opacity: 0.6 }}
                  contentStyle={{
                    backgroundColor: "var(--surface-elevated)",
                    border: "1px solid var(--border-tooltip)",
                    borderRadius: "6px",
                    fontSize: "12px",
                    color: "var(--text-primary)",
                  }}
                  formatter={(value: number, name: string) => [
                    statScope === "avg"
                      ? `${Number(value).toFixed(2)} / match`
                      : `${Number(value)} total`,
                    name === "pairA"
                      ? headToHead.pair_a_label
                      : headToHead.pair_b_label,
                  ]}
                />
                <Bar
                  dataKey="pairA"
                  fill="var(--accent-court)"
                  barSize={18}
                  radius={[2, 2, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="pairB"
                  fill="var(--text-secondary)"
                  barSize={18}
                  radius={[2, 2, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}
