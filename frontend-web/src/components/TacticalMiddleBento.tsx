"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useLanguage } from "@/components/LanguageProvider";
import { RowsSkeleton } from "@/components/TelemetrySkeleton";
import { translateCourtFilter, translateRoundName } from "@/lib/i18n";
import type { CourtTypeFilter, MatchRecord, PlayerSummary } from "@/types/padel";

interface TacticalMiddleBentoProps {
  players: PlayerSummary[];
  latestRankingDate: string | null;
  playersLoading: boolean;
  playersError: string | null;
  onRetryPlayers: () => void;
  matches: MatchRecord[];
  totalMatches: number;
  matchesPage: number;
  matchesPageSize: number;
  courtTypeFilter: CourtTypeFilter;
  seasonFilter: number | null;
  matchesLoading: boolean;
  matchesError: string | null;
  onRetryMatches: () => void;
  onChangeMatchesPage: (page: number) => void;
  onResetFilters: () => void;
}

function buildPaginationItems(
  currentPage: number,
  totalPages: number,
): (number | "ellipsis")[] {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  const pages = new Set<number>([1, totalPages, currentPage]);
  if (currentPage > 1) pages.add(currentPage - 1);
  if (currentPage < totalPages) pages.add(currentPage + 1);
  if (currentPage === 1) pages.add(3);
  if (currentPage === totalPages) pages.add(totalPages - 2);

  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);

  const items: (number | "ellipsis")[] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      items.push("ellipsis");
    }
    items.push(sorted[i]);
  }
  return items;
}

type RightTab = "matches" | "standings" | "trajectory";

const RIGHT_TAB_IDS: RightTab[] = ["matches", "standings", "trajectory"];

const SERIES_COLORS = ["var(--accent-court)", "var(--text-primary)", "var(--accent-volt)", "var(--text-secondary)"];

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length < 2) return isoDate;
  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const monthIndex = Number(parts[1]) - 1;
  const yearShort = parts[0].slice(-2);
  return `${monthNames[monthIndex] ?? parts[1]} '${yearShort}`;
}

export function TacticalMiddleBento({
  players,
  latestRankingDate,
  playersLoading,
  playersError,
  onRetryPlayers,
  matches,
  totalMatches,
  matchesPage,
  matchesPageSize,
  courtTypeFilter,
  seasonFilter,
  matchesLoading,
  matchesError,
  onRetryMatches,
  onChangeMatchesPage,
  onResetFilters,
}: TacticalMiddleBentoProps) {
  const { lang, t } = useLanguage();
  const [rightTab, setRightTab] = useState<RightTab>("matches");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const tabRefs = useRef<Partial<Record<RightTab, HTMLButtonElement | null>>>({});

  const rightTabs: { id: RightTab; label: string }[] = [
    { id: "matches", label: t.tactical.tabMatches },
    { id: "standings", label: t.tactical.tabStandings },
    { id: "trajectory", label: t.tactical.tabTrajectory },
  ];

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % RIGHT_TAB_IDS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + RIGHT_TAB_IDS.length) % RIGHT_TAB_IDS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = RIGHT_TAB_IDS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = RIGHT_TAB_IDS[nextIndex];
      setRightTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  };

  const topPerformers = useMemo(() => players.slice(0, 6), [players]);
  const standingsRows = useMemo(() => players.slice(0, 10), [players]);

  const activeTrajectoryIds = useMemo(() => {
    if (selectedIds.length > 0) {
      return selectedIds.filter((id) => players.some((p) => p.id === id));
    }
    return players.slice(0, 4).map((p) => p.id);
  }, [selectedIds, players]);

  const activeTrajectoryPlayers = useMemo(
    () =>
      activeTrajectoryIds
        .map((id) => players.find((p) => p.id === id))
        .filter((p): p is PlayerSummary => Boolean(p)),
    [activeTrajectoryIds, players],
  );

  const trajectoryData = useMemo(() => {
    if (activeTrajectoryPlayers.length === 0) return [];
    const byDate = new Map<string, Record<string, string | number>>();

    for (const player of activeTrajectoryPlayers) {
      for (const point of player.ranking_history) {
        const existing = byDate.get(point.ranking_date) ?? {
          date: point.ranking_date,
          label: formatShortDate(point.ranking_date),
        };
        existing[player.player_code] = point.fip_points;
        byDate.set(point.ranking_date, existing);
      }
    }

    return Array.from(byDate.values()).sort((a, b) =>
      String(a.date).localeCompare(String(b.date)),
    );
  }, [activeTrajectoryPlayers]);

  const togglePerformer = (playerId: number) => {
    setSelectedIds((prev) => {
      const current = prev.length > 0 ? prev : players.slice(0, 4).map((p) => p.id);
      if (current.includes(playerId)) {
        if (current.length === 1) return current;
        return current.filter((id) => id !== playerId);
      }
      if (current.length >= 4) {
        return [...current.slice(1), playerId];
      }
      return [...current, playerId];
    });
  };

  const courtLabel = translateCourtFilter(courtTypeFilter, lang);

  const totalMatchPages = Math.max(1, Math.ceil(totalMatches / matchesPageSize));
  const matchRangeStart = totalMatches === 0 ? 0 : (matchesPage - 1) * matchesPageSize + 1;
  const matchRangeEnd = Math.min(totalMatches, matchRangeStart + matches.length - 1);
  const paginationItems = useMemo(
    () => buildPaginationItems(matchesPage, totalMatchPages),
    [matchesPage, totalMatchPages],
  );

  return (
    <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-12">
      {/* Left Bento Card (5 cols): Top FIP Performers */}
      <section
        aria-labelledby="top-performers-heading"
        className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-hairline bg-surface lg:col-span-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline p-4 sm:p-5 lg:min-h-[76px] lg:items-center">
          <div>
            <h2
              id="top-performers-heading"
              className="text-sm font-medium leading-snug tracking-tight text-ink sm:text-base"
            >
              {t.tactical.topPerformersTitle}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {t.tactical.topPerformersHint}
            </p>
          </div>
          <p className="font-mono text-[11px] tracking-tight tabular-nums text-ink-muted">
            {latestRankingDate ?? t.tactical.snapshotFallback}
          </p>
        </div>

        <div className="flex-1">
          {playersLoading ? (
            <RowsSkeleton
              rows={6}
              edgeToEdge
              label={t.tactical.loadingPerformers}
            />
          ) : playersError ? (
            <div role="alert" className="p-4 sm:p-5">
              <div className="border-l-2 border-error py-1 pl-3.5">
                <p className="text-sm text-error">
                  {t.tactical.performersErrorPrefix}: {playersError}
                </p>
                <button
                  type="button"
                  onClick={onRetryPlayers}
                  className="mt-3 min-h-[44px] rounded-md border border-control bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
                >
                  {t.tactical.retryPerformers}
                </button>
              </div>
            </div>
          ) : topPerformers.length === 0 ? (
            <p className="p-4 text-sm text-ink-muted sm:p-5">
              {t.tactical.noPerformers}
            </p>
          ) : (
            <div className="divide-y divide-hairline">
              {topPerformers.map((player) => {
                const isSelected = activeTrajectoryIds.includes(player.id);
                const isLeader = player.rank_position === 1;
                return (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => togglePerformer(player.id)}
                    aria-pressed={isSelected}
                    className={`flex min-h-[56px] w-full items-center justify-between gap-3 border-l-2 px-4 py-3 text-left transition-colors duration-150 active:bg-surface-elevated sm:px-5 ${
                      isSelected
                        ? "border-l-court bg-canvas/60 text-ink"
                        : "border-l-transparent bg-transparent text-ink-muted hover:bg-surface-elevated/50 hover:text-ink"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`w-6 shrink-0 text-right font-mono text-xs font-semibold tracking-tight tabular-nums ${
                          isLeader ? "text-volt" : "text-ink-muted"
                        }`}
                      >
                        {String(player.rank_position).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                          <span className="truncate">{player.full_name}</span>
                          {isSelected && (
                            <span className="inline-flex shrink-0 items-center text-court-bright">
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span className="sr-only">{t.tactical.pinnedIndicator}</span>
                            </span>
                          )}
                        </p>
                        <p className="truncate font-mono text-[11px] tracking-tight tabular-nums text-ink-muted">
                          {player.nationality} · {player.preferred_side === "left" ? t.common.reves : t.common.drive} ·{" "}
                          {player.win_rate_pct.toFixed(0)}% {t.tactical.winShort} ({player.matches_played} {t.common.matchesShort})
                        </p>
                      </div>
                    </div>

                    {/* Right-side FIP Points Badge */}
                    <span
                      className={`shrink-0 rounded-md border border-hairline bg-canvas px-2.5 py-1 font-mono text-xs font-semibold tracking-tight tabular-nums ${
                        isLeader ? "text-volt" : "text-ink"
                      }`}
                    >
                      {player.fip_points.toLocaleString("en-US")}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Right Bento Card (7 cols): Recent Matches / FIP Standings / Trajectory */}
      <section
        aria-labelledby="standings-matches-heading"
        className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-hairline bg-surface lg:col-span-7"
      >
        <div className="flex flex-col gap-3 border-b border-hairline p-4 sm:p-5 lg:min-h-[76px] xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <h2
              id="standings-matches-heading"
              className="text-sm font-medium leading-snug tracking-tight text-ink sm:text-base"
            >
              {rightTab === "matches"
                ? totalMatches > 0 && matches.length > 0
                  ? t.tactical.recentMatchesRangeTitle(matchRangeStart, matchRangeEnd, totalMatches)
                  : t.tactical.recentMatchesTitle(matches.length, totalMatches)
                : rightTab === "standings"
                  ? t.tactical.standingsTitle
                  : t.tactical.trajectoryTitle}
            </h2>
            <p className="mt-0.5 font-mono text-xs tracking-tight tabular-nums text-ink-muted">
              {rightTab === "matches"
                ? `${courtLabel} · ${seasonFilter ? seasonFilter : t.common.allSeasons}`
                : rightTab === "standings"
                  ? t.tactical.standingsSubtitle
                  : t.tactical.trajectorySubtitle}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={t.tactical.standingsViewsAria}
            className="no-scrollbar inline-flex max-w-full overflow-x-auto rounded-md border border-hairline bg-canvas p-0.5"
          >
            {rightTabs.map((tab, index) => {
              const selected = rightTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  id={`bento-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`bento-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setRightTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                  className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-sm px-3 text-xs font-medium transition-colors duration-150 ${
                    selected
                      ? "bg-court font-semibold text-canvas hover:bg-court-bright active:bg-court-bright"
                      : "text-ink-muted hover:text-ink active:bg-surface-elevated"
                  }`}
                >
                  {tab.id === "trajectory"
                    ? `${tab.label} (${activeTrajectoryPlayers.length})`
                    : tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab 1: Compact Recent Matches */}
        {rightTab === "matches" && (
          <div
            id="bento-panel-matches"
            role="tabpanel"
            aria-labelledby="bento-tab-matches"
            className="flex-1"
          >
            {matchesLoading ? (
              <div className="min-h-[270px]">
                <RowsSkeleton
                  rows={matchesPageSize}
                  edgeToEdge
                  label={t.tactical.loadingMatches}
                />
              </div>
            ) : matchesError ? (
              <div role="alert" className="p-4 sm:p-5">
                <div className="border-l-2 border-error py-1 pl-3.5">
                  <p className="text-sm text-error">
                    {t.tactical.matchesErrorPrefix}: {matchesError}
                  </p>
                  <button
                    type="button"
                    onClick={onRetryMatches}
                    className="mt-3 min-h-[44px] rounded-md border border-control bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
                  >
                    {t.tactical.retryMatches}
                  </button>
                </div>
              </div>
            ) : matches.length === 0 ? (
              <div className="p-4 sm:p-5">
                <p className="max-w-prose text-sm leading-relaxed text-ink-muted">
                  {t.tactical.noMatches}
                </p>
                {(courtTypeFilter !== "all" || seasonFilter !== null) && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="mt-3 min-h-[44px] rounded-md border border-court bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-surface-elevated active:bg-hairline"
                  >
                    {t.tactical.resetFilters}
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Mobile & Narrow Tablet Stacked Cards */}
                <div className="divide-y divide-hairline lg:hidden">
                  {matches.map((match) => {
                    const pairA = `${match.team_a_left.short_name} / ${match.team_a_right.short_name}`;
                    const pairB = `${match.team_b_left.short_name} / ${match.team_b_right.short_name}`;
                    return (
                      <article key={match.id} className="space-y-1.5 px-4 py-3.5 sm:px-5">
                        <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-ink-muted">
                          <span>
                            {match.match_date} · {translateRoundName(match.round_name, lang)}
                          </span>
                          <span className="uppercase">{match.court_type}</span>
                        </div>
                        <p className="text-xs text-ink-muted">{match.tournament_name}</p>
                        <div className="space-y-0.5 text-sm leading-snug">
                          <p
                            className={
                              match.winner_team === "A"
                                ? "font-semibold text-volt"
                                : "text-ink"
                            }
                          >
                            {pairA}
                          </p>
                          <p
                            className={
                              match.winner_team === "B"
                                ? "font-semibold text-volt"
                                : "text-ink"
                            }
                          >
                            {pairB}
                          </p>
                        </div>
                        <p className="font-mono text-xs font-semibold tabular-nums text-ink">
                          {match.score}
                        </p>
                      </article>
                    );
                  })}
                </div>

                {/* Laptop & Desktop Dense Table */}
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-canvas/60">
                      <tr className="border-b border-hairline text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                        <th scope="col" className="py-2.5 pl-5 pr-3">{t.tactical.colDate}</th>
                        <th scope="col" className="px-3 py-2.5">{t.tactical.colRound}</th>
                        <th scope="col" className="px-3 py-2.5">{t.tactical.colMatchup}</th>
                        <th scope="col" className="px-3 py-2.5">{t.tactical.colCourt}</th>
                        <th scope="col" className="py-2.5 pl-3 pr-5 text-right">{t.tactical.colScore}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {matches.map((match) => {
                        const pairA = `${match.team_a_left.short_name} / ${match.team_a_right.short_name}`;
                        const pairB = `${match.team_b_left.short_name} / ${match.team_b_right.short_name}`;
                        return (
                          <tr
                            key={match.id}
                            className="transition-colors duration-150 hover:bg-surface-elevated/60"
                          >
                            <td className="whitespace-nowrap py-2.5 pl-5 pr-3 font-mono text-[11px] tracking-tight tabular-nums text-ink-muted">
                              {match.match_date}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-ink-muted">
                              {translateRoundName(match.round_name, lang)}
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={
                                  match.winner_team === "A"
                                    ? "font-semibold text-volt"
                                    : "text-ink"
                                }
                              >
                                {pairA}
                              </span>
                              <span className="mx-1.5 text-ink-muted">vs</span>
                              <span
                                className={
                                  match.winner_team === "B"
                                    ? "font-semibold text-volt"
                                    : "text-ink"
                                }
                              >
                                {pairB}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5">
                              <span
                                className={`font-mono text-[11px] uppercase ${
                                  match.court_type === "indoor"
                                    ? "text-court-bright"
                                    : "text-ink-muted"
                                }`}
                              >
                                {match.court_type}
                              </span>
                            </td>
                            <td className="whitespace-nowrap py-2.5 pl-3 pr-5 text-right font-mono text-xs font-semibold tracking-tight tabular-nums text-ink">
                              {match.score}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {totalMatchPages > 1 && (
                  <nav
                    aria-label={t.tactical.paginationAria}
                    className="flex items-center justify-between gap-3 border-t border-hairline px-4 py-2.5 sm:px-5"
                  >
                    <p className="hidden font-mono text-xs tabular-nums text-ink-muted sm:block">
                      {t.tactical.pageIndicator(matchesPage, totalMatchPages)}
                    </p>

                    <div className="flex w-full items-center justify-between gap-0.5 sm:w-auto sm:justify-end">
                      <button
                        type="button"
                        onClick={() => onChangeMatchesPage(Math.max(1, matchesPage - 1))}
                        disabled={matchesPage <= 1 || matchesLoading}
                        aria-label={t.tactical.prevPageAria}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-ink-muted transition-colors duration-150 enabled:hover:bg-surface enabled:hover:text-ink enabled:active:bg-surface-elevated disabled:opacity-35"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <span className="font-mono text-xs tabular-nums text-ink-muted sm:hidden">
                        {t.tactical.pageIndicator(matchesPage, totalMatchPages)}
                      </span>

                      <div className="hidden items-center sm:flex">
                        {paginationItems.map((item, idx) =>
                          item === "ellipsis" ? (
                            <span
                              key={`ellipsis-${idx}`}
                              aria-hidden="true"
                              className="inline-flex h-11 w-6 items-center justify-center font-mono text-xs text-ink-muted"
                            >
                              ...
                            </span>
                          ) : (
                            <button
                              key={item}
                              type="button"
                              onClick={() => onChangeMatchesPage(item)}
                              disabled={matchesLoading}
                              aria-current={item === matchesPage ? "page" : undefined}
                              className="group inline-flex min-h-[44px] min-w-[44px] items-center justify-center font-mono text-xs tabular-nums"
                            >
                              <span
                                className={`inline-flex h-8 min-w-[32px] items-center justify-center rounded-md px-2 transition-colors duration-150 ${
                                  item === matchesPage
                                    ? "bg-court font-semibold text-canvas group-hover:bg-court-bright group-active:bg-court-bright"
                                    : "font-medium text-ink-muted group-hover:bg-surface group-hover:text-ink group-active:bg-surface-elevated"
                                }`}
                              >
                                {item}
                              </span>
                            </button>
                          ),
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onChangeMatchesPage(Math.min(totalMatchPages, matchesPage + 1))
                        }
                        disabled={matchesPage >= totalMatchPages || matchesLoading}
                        aria-label={t.tactical.nextPageAria}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-ink-muted transition-colors duration-150 enabled:hover:bg-surface enabled:hover:text-ink enabled:active:bg-surface-elevated disabled:opacity-35"
                      >
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </nav>
                )}
              </>
            )}
          </div>
        )}

        {/* Tab 2: Compact League-Style FIP Standings */}
        {rightTab === "standings" && (
          <div
            id="bento-panel-standings"
            role="tabpanel"
            aria-labelledby="bento-tab-standings"
            tabIndex={0}
            aria-label={t.tactical.standingsTableAria}
            className="flex-1 overflow-x-auto"
          >
            {playersLoading ? (
              <RowsSkeleton rows={6} edgeToEdge label={t.tactical.loadingStandings} />
            ) : playersError ? (
              <div role="alert" className="p-4 sm:p-5">
                <div className="border-l-2 border-error py-1 pl-3.5">
                  <p className="text-sm text-error">
                    {t.tactical.performersErrorPrefix}: {playersError}
                  </p>
                  <button
                    type="button"
                    onClick={onRetryPlayers}
                    className="mt-3 min-h-[44px] rounded-md border border-control bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
                  >
                    {t.tactical.retryPerformers}
                  </button>
                </div>
              </div>
            ) : standingsRows.length === 0 ? (
              <div className="p-4 sm:p-5">
                <p className="text-sm text-ink-muted">{t.tactical.noStandings}</p>
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-hairline bg-canvas/60 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    <th scope="col" className="py-2.5 pl-5 pr-3">{t.tactical.colPos}</th>
                    <th scope="col" className="px-3 py-2.5">{t.tactical.colPlayer}</th>
                    <th scope="col" className="hidden px-3 py-2.5 sm:table-cell">{t.tactical.colSide}</th>
                    <th scope="col" className="hidden px-3 py-2.5 text-right sm:table-cell">{t.tactical.colPlayed}</th>
                    <th scope="col" className="hidden px-3 py-2.5 text-right sm:table-cell">{t.tactical.colWon}</th>
                    <th scope="col" className="px-3 py-2.5 text-right">{t.tactical.colWinPct}</th>
                    <th scope="col" className="py-2.5 pl-3 pr-5 text-right">{t.tactical.colFipPts}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {standingsRows.map((p) => (
                    <tr
                      key={p.id}
                      className="transition-colors duration-150 hover:bg-surface-elevated/60"
                    >
                      <td
                        className={`py-2.5 pl-5 pr-3 font-mono font-semibold tracking-tight tabular-nums ${
                          p.rank_position === 1 ? "text-volt" : "text-ink-muted"
                        }`}
                      >
                        {String(p.rank_position).padStart(2, "0")}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="font-semibold text-ink">{p.full_name}</span>
                        <span className="ml-2 font-mono text-[11px] text-ink-muted">
                          {p.nationality}
                        </span>
                      </td>
                      <td className="hidden px-3 py-2.5 font-mono text-[11px] uppercase text-ink-muted sm:table-cell">
                        {p.preferred_side === "left" ? t.common.reves : t.common.drive}
                      </td>
                      <td className="hidden px-3 py-2.5 text-right font-mono tracking-tight tabular-nums text-ink-muted sm:table-cell">
                        {p.matches_played}
                      </td>
                      <td className="hidden px-3 py-2.5 text-right font-mono tracking-tight tabular-nums text-ink sm:table-cell">
                        {p.matches_won}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tracking-tight tabular-nums text-ink">
                        {p.win_rate_pct.toFixed(1)}%
                      </td>
                      <td
                        className={`py-2.5 pl-3 pr-5 text-right font-mono font-semibold tracking-tight tabular-nums ${
                          p.rank_position === 1 ? "text-volt" : "text-court-bright"
                        }`}
                      >
                        {p.fip_points.toLocaleString("en-US")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Tab 3: FIP Trajectory LineChart */}
        {rightTab === "trajectory" && (
          <div
            id="bento-panel-trajectory"
            role="tabpanel"
            aria-labelledby="bento-tab-trajectory"
            className="p-4 sm:p-5"
          >
            {playersLoading ? (
              <RowsSkeleton rows={5} label={t.tactical.loadingPerformers} />
            ) : playersError ? (
              <div role="alert">
                <p className="text-sm text-error">
                  {t.tactical.performersErrorPrefix}: {playersError}
                </p>
                <button
                  type="button"
                  onClick={onRetryPlayers}
                  className="mt-3 min-h-[44px] rounded-md border border-control bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
                >
                  {t.tactical.retryPerformers}
                </button>
              </div>
            ) : trajectoryData.length === 0 ? (
              <p className="max-w-prose text-sm leading-relaxed text-ink-muted">
                {t.tactical.noTrajectory}
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  {activeTrajectoryPlayers.map((player, index) => (
                    <span
                      key={player.id}
                      className="inline-flex items-center gap-1.5 rounded-md border border-hairline bg-canvas px-2 py-1 text-xs text-ink"
                    >
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-xs"
                        style={{
                          backgroundColor: SERIES_COLORS[index % SERIES_COLORS.length],
                        }}
                      />
                      <span>{player.short_name}</span>
                      <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                        #{player.rank_position}
                      </span>
                    </span>
                  ))}
                </div>

                <div className="mt-4 h-[230px] w-full min-w-0 sm:h-[290px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={trajectoryData}
                      margin={{ top: 8, right: 8, left: -4, bottom: 4 }}
                    >
                      <CartesianGrid
                        stroke="var(--border-hairline)"
                        strokeDasharray="2 2"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        stroke="var(--text-secondary)"
                        tick={{
                          fill: "var(--text-secondary)",
                          fontSize: 10,
                          fontFamily: "var(--font-jetbrains-mono)",
                        }}
                        tickLine={false}
                        axisLine={{ stroke: "var(--border-hairline)" }}
                        minTickGap={28}
                      />
                      <YAxis
                        stroke="var(--text-secondary)"
                        tick={{
                          fill: "var(--text-secondary)",
                          fontSize: 10,
                          fontFamily: "var(--font-jetbrains-mono)",
                        }}
                        tickLine={false}
                        axisLine={false}
                        width={44}
                        tickFormatter={(val: number) => `${(val / 1000).toFixed(0)}k`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--surface-elevated)",
                          border: "1px solid var(--border-tooltip)",
                          borderRadius: "6px",
                          fontSize: "12px",
                          color: "var(--text-primary)",
                        }}
                        labelStyle={{
                          color: "var(--text-secondary)",
                          fontFamily: "var(--font-jetbrains-mono)",
                          fontSize: "11px",
                          marginBottom: "4px",
                        }}
                        formatter={(value: number, name: string) => {
                          const matched = activeTrajectoryPlayers.find(
                            (p) => p.player_code === name,
                          );
                          return [
                            `${Number(value).toLocaleString("en-US")} ${t.common.ptsUnit}`,
                            matched ? matched.short_name : name,
                          ];
                        }}
                      />
                      {activeTrajectoryPlayers.map((player, index) => (
                        <Line
                          key={player.player_code}
                          type="monotone"
                          dataKey={player.player_code}
                          stroke={SERIES_COLORS[index % SERIES_COLORS.length]}
                          strokeWidth={index === 0 ? 2.2 : 1.7}
                          dot={trajectoryData.length <= 2 ? { r: 3.5, strokeWidth: 0 } : false}
                          activeDot={{ r: 4, strokeWidth: 0 }}
                          isAnimationActive={false}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
