"use client";

import { useState } from "react";
import { AlertCircle, ArrowLeftRight } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useLanguage } from "@/components/LanguageProvider";
import { MotionCard } from "@/components/MotionCard";
import { TelemetrySelect } from "@/components/TelemetrySelect";
import {
  ScoreboardSkeleton,
  TugOfWarSkeleton,
} from "@/components/TelemetrySkeleton";
import { TugOfWarStats, type TugOfWarRow } from "@/components/TugOfWarStats";
import { WordReveal } from "@/components/WordReveal";
import {
  translateCourtFilter,
  translateH2hMetricLabel,
  translateRoundName,
} from "@/lib/i18n";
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
  const { lang, t } = useLanguage();
  const seriesLeader: "A" | "B" | "tie" =
    !headToHead || headToHead.total_matches === 0
      ? "tie"
      : headToHead.pair_a_wins > headToHead.pair_b_wins
        ? "A"
        : headToHead.pair_b_wins > headToHead.pair_a_wins
          ? "B"
          : "tie";

  const latestMeeting = headToHead?.meetings?.[0] ?? null;
  const courtLabel = translateCourtFilter(courtTypeFilter, lang);
  const courtSuffix =
    courtTypeFilter === "all"
      ? ""
      : lang === "id"
        ? ` di lapangan ${courtLabel}`
        : ` on ${courtTypeFilter} courts`;

  return (
    <MotionCard
      as="section"
      ariaLabelledBy="h2h-scoreboard-heading"
      className="overflow-hidden rounded-lg border border-hairline bg-surface"
    >
      {/* Top Bar: Title + Locked-Width Pair Selectors */}
      <div className="border-b border-hairline p-4 sm:p-5 lg:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0 xl:shrink-0">
            <h2
              id="h2h-scoreboard-heading"
              className="text-sm font-medium leading-snug tracking-tight text-ink sm:text-base xl:whitespace-nowrap"
            >
              {t.tactical.scoreboardTitle(courtLabel)}
            </h2>
            <p className="mt-0.5 font-mono text-xs tracking-tight tabular-nums text-ink-muted">
              {headToHead && headToHead.total_matches > 0
                ? t.tactical.recordedMatchesMeta(headToHead.total_matches)
                : t.tactical.defaultPairMeta}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-end xl:w-[480px] xl:shrink-0">
            <div className="min-w-0">
              <label
                htmlFor="pair-a-select"
                className="block text-[11px] font-medium uppercase tracking-wider text-court-bright"
              >
                {t.tactical.pairALabel}
              </label>
              <div className="mt-1">
                <TelemetrySelect
                  id="pair-a-select"
                  value={selectedPairAKey}
                  onChange={(e) => onSelectPairA(e.target.value)}
                  disabled={pairs.length === 0}
                >
                  {pairs.length === 0 ? (
                    <option value="">
                      {error ? t.common.pairsUnavailable : t.common.loadingPairs}
                    </option>
                  ) : (
                    pairs.map((pair) => (
                      <option
                        key={pair.pair_key}
                        value={pair.pair_key}
                        disabled={pair.pair_key === selectedPairBKey}
                      >
                        {pair.label} ({pair.matches_played} {t.common.matchesShort})
                      </option>
                    ))
                  )}
                </TelemetrySelect>
              </div>
            </div>

            <button
              type="button"
              onClick={onSwapPairs}
              aria-label={t.tactical.swapPairsAria}
              aria-busy={loading}
              disabled={pairs.length < 2 || loading || !selectedPairAKey || !selectedPairBKey}
              className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-md border border-control bg-canvas px-3 text-xs font-medium text-ink transition-colors duration-150 enabled:hover:border-ink enabled:hover:bg-surface-elevated enabled:active:bg-hairline disabled:opacity-60"
            >
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              <span className="sm:sr-only">{t.tactical.swapPairs}</span>
            </button>

            <div className="min-w-0">
              <label
                htmlFor="pair-b-select"
                className="block text-[11px] font-medium uppercase tracking-wider text-ink-muted"
              >
                {t.tactical.pairBLabel}
              </label>
              <div className="mt-1">
                <TelemetrySelect
                  id="pair-b-select"
                  value={selectedPairBKey}
                  onChange={(e) => onSelectPairB(e.target.value)}
                  disabled={pairs.length === 0}
                >
                  {pairs.length === 0 ? (
                    <option value="">
                      {error ? t.common.pairsUnavailable : t.common.loadingPairs}
                    </option>
                  ) : (
                    pairs.map((pair) => (
                      <option
                        key={pair.pair_key}
                        value={pair.pair_key}
                        disabled={pair.pair_key === selectedPairAKey}
                      >
                        {pair.label} ({pair.matches_played} {t.common.matchesShort})
                      </option>
                    ))
                  )}
                </TelemetrySelect>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Broadcast Scoreboard Panel Body */}
      <div className="bg-canvas/50 p-4 sm:p-5 lg:p-6">
        {loading ? (
          <ScoreboardSkeleton label={t.tactical.loadingH2h} />
        ) : error ? (
          <div role="alert" className="border-l-2 border-error pl-3.5">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
              <p className="text-sm text-error">
                {t.tactical.h2hErrorPrefix}: {error}
              </p>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 min-h-[44px] rounded-md border border-control bg-surface px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
            >
              {t.tactical.retryComparison}
            </button>
          </div>
        ) : !headToHead || headToHead.total_matches === 0 ? (
          <div className="max-w-prose">
            <p className="text-sm font-medium leading-relaxed text-ink">
              {t.tactical.noH2hTitle(courtSuffix)}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">
              {t.tactical.noH2hHint}
            </p>
            {courtTypeFilter !== "all" && (
              <button
                type="button"
                onClick={onResetCourtFilter}
                className="mt-3 min-h-[44px] rounded-md border border-court bg-surface px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-surface-elevated active:bg-hairline"
              >
                {t.tactical.showAllCourts}
              </button>
            )}
          </div>
        ) : (
          <div>
            {/* 3-Column Pro Broadcast Scoreboard */}
            <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[1fr_auto_1fr]">
              {/* Pair A */}
              <div className="min-w-0 text-center md:text-right">
                <span className="inline-block rounded-md border border-hairline bg-surface px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider tabular-nums text-court-bright">
                  {t.tactical.pairAWinBadge(headToHead.pair_a_win_pct.toFixed(1))}
                </span>
                <p className="mt-2 truncate text-lg font-semibold leading-snug tracking-tight text-ink sm:text-xl">
                  {headToHead.pair_a_label}
                </p>
                <p className="mt-1 font-mono text-xs tracking-tight tabular-nums text-ink-muted">
                  W/UE {headToHead.pair_a_stats.winner_error_ratio.toFixed(2)} · Net{" "}
                  {headToHead.pair_a_stats.net_win_pct.toFixed(1)}%
                </p>
              </div>

              {/* Center Big Score */}
              <div className="flex flex-col items-center justify-center px-3 text-center">
                <p className="font-display text-5xl font-bold leading-none tracking-tight tabular-nums text-ink sm:text-6xl">
                  <span className={seriesLeader === "A" ? "text-volt" : "text-ink"}>
                    {headToHead.pair_a_wins}
                  </span>
                  <span aria-hidden="true" className="mx-3 text-ink-muted">:</span>
                  <span className={seriesLeader === "B" ? "text-volt" : "text-ink"}>
                    {headToHead.pair_b_wins}
                  </span>
                </p>
                <div
                  aria-hidden="true"
                  className="mt-3 flex h-1.5 w-44 overflow-hidden rounded-sm bg-hairline"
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
              <div className="min-w-0 text-center md:text-left">
                <span className="inline-block rounded-md border border-hairline bg-surface px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider tabular-nums text-ink-muted">
                  {t.tactical.pairBWinBadge(headToHead.pair_b_win_pct.toFixed(1))}
                </span>
                <p className="mt-2 truncate text-lg font-semibold leading-snug tracking-tight text-ink sm:text-xl">
                  {headToHead.pair_b_label}
                </p>
                <p className="mt-1 font-mono text-xs tracking-tight tabular-nums text-ink-muted">
                  W/UE {headToHead.pair_b_stats.winner_error_ratio.toFixed(2)} · Net{" "}
                  {headToHead.pair_b_stats.net_win_pct.toFixed(1)}%
                </p>
              </div>
            </div>

            {/* Latest Meeting Footer Strip */}
            {latestMeeting && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-hairline pt-3 font-mono text-xs tabular-nums text-ink-muted">
                <span>
                  {t.tactical.latestPrefix}{" "}
                  <strong className="font-semibold text-ink">{latestMeeting.tournament_name}</strong>{" "}
                  ({translateRoundName(latestMeeting.round_name, lang)})
                </span>
                <span>{latestMeeting.match_date}</span>
                <span className="font-semibold text-ink">{latestMeeting.score}</span>
                <span className="uppercase">{latestMeeting.court_type}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </MotionCard>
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
  const { lang, t } = useLanguage();
  const [statScope, setStatScope] = useState<"avg" | "total">("avg");
  const [viewMode, setViewMode] = useState<"tug" | "chart">("tug");

  const tugRows: TugOfWarRow[] = headToHead
    ? [
        ...headToHead.metric_comparison.map((m) => ({
          key: m.metric_key,
          label: translateH2hMetricLabel(m.metric_key, m.label, lang),
          leftValue: statScope === "avg" ? m.pair_a_avg : m.pair_a_total,
          rightValue: statScope === "avg" ? m.pair_b_avg : m.pair_b_total,
          leftDisplay:
            statScope === "avg" ? m.pair_a_avg.toFixed(1) : String(m.pair_a_total),
          rightDisplay:
            statScope === "avg" ? m.pair_b_avg.toFixed(1) : String(m.pair_b_total),
          leader: m.leader,
          hint: m.better_direction === "lower" ? t.common.lowerBetter : undefined,
        })),
        {
          key: "net_win_pct",
          label: t.tactical.netDominance,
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
          label: t.tactical.winnerUeRatio,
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
      metric: translateH2hMetricLabel(item.metric_key, item.label, lang),
      pairA: statScope === "avg" ? item.pair_a_avg : item.pair_a_total,
      pairB: statScope === "avg" ? item.pair_b_avg : item.pair_b_total,
    })) ?? [];

  return (
    <MotionCard
      as="section"
      ariaLabelledBy="match-stats-tug-heading"
      delay={0.08}
      className="rounded-lg border border-hairline bg-surface p-4 sm:p-5 lg:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-hairline pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <WordReveal
            as="h2"
            id="match-stats-tug-heading"
            text={t.tactical.matchStatsTitle}
            className="text-sm font-medium leading-snug tracking-tight text-ink sm:text-base"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="no-scrollbar inline-flex max-w-full overflow-x-auto rounded-md border border-control bg-canvas p-0.5">
            {(
              [
                { value: "avg", label: t.tactical.perMatch },
                { value: "total", label: t.tactical.seriesTotal },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatScope(opt.value)}
                aria-pressed={statScope === opt.value}
                className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-sm px-3 text-xs font-medium transition-colors duration-150 ${
                  statScope === opt.value
                    ? "bg-court font-semibold text-canvas hover:bg-court-bright active:bg-court-bright"
                    : "text-ink-muted hover:text-ink active:bg-surface-elevated"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="no-scrollbar inline-flex max-w-full overflow-x-auto rounded-md border border-control bg-canvas p-0.5">
            {(
              [
                { value: "tug", label: t.tactical.tugOfWar },
                { value: "chart", label: t.tactical.barChart },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setViewMode(opt.value)}
                aria-pressed={viewMode === opt.value}
                className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-sm px-3 text-xs font-medium transition-colors duration-150 ${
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

      <div className="pt-4">
        {loading ? (
          <TugOfWarSkeleton rows={6} label={t.tactical.loadingMatchStats} />
        ) : !headToHead || headToHead.total_matches === 0 ? (
          <p className="max-w-prose text-sm leading-relaxed text-ink-muted">
            {t.tactical.emptyMatchStats}
          </p>
        ) : viewMode === "tug" ? (
          <TugOfWarStats
            leftTeamLabel={headToHead.pair_a_label}
            rightTeamLabel={headToHead.pair_b_label}
            rows={tugRows}
          />
        ) : (
          <div className="h-[220px] w-full min-w-0 sm:h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartRows}
                margin={{ top: 10, right: 8, left: -6, bottom: 4 }}
                barGap={6}
              >
                <CartesianGrid
                  stroke="var(--border-hairline)"
                  strokeDasharray="2 2"
                  vertical={false}
                />
                <XAxis
                  dataKey="metric"
                  interval={0}
                  stroke="var(--text-secondary)"
                  tick={{ fill: "var(--text-secondary)", fontSize: 10 }}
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
                      ? `${Number(value).toFixed(2)} ${t.common.perMatchUnit}`
                      : `${Number(value)} ${t.common.totalUnit}`,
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
    </MotionCard>
  );
}
