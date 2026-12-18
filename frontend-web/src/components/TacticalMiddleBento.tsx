"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { RowsSkeleton } from "@/components/TelemetrySkeleton";
import type { CourtTypeFilter, MatchRecord, PlayerSummary } from "@/types/padel";

interface TacticalMiddleBentoProps {
  players: PlayerSummary[];
  latestRankingDate: string | null;
  playersLoading: boolean;
  playersError: string | null;
  onRetryPlayers: () => void;
  matches: MatchRecord[];
  totalMatches: number;
  courtTypeFilter: CourtTypeFilter;
  seasonFilter: number | null;
  matchesLoading: boolean;
  matchesLoadingMore: boolean;
  matchesError: string | null;
  onRetryMatches: () => void;
  onLoadMoreMatches: () => void;
}

type RightTab = "matches" | "standings" | "trajectory";

const RIGHT_TABS: { id: RightTab; label: string }[] = [
  { id: "matches", label: "Recent Matches" },
  { id: "standings", label: "FIP Standings" },
  { id: "trajectory", label: "Trajectory" },
];

const SERIES_COLORS = ["var(--accent-court)", "var(--text-primary)", "var(--accent-volt)", "var(--text-secondary)"];

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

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
  courtTypeFilter,
  seasonFilter,
  matchesLoading,
  matchesLoadingMore,
  matchesError,
  onRetryMatches,
  onLoadMoreMatches,
}: TacticalMiddleBentoProps) {
  const [rightTab, setRightTab] = useState<RightTab>("matches");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const tabRefs = useRef<Partial<Record<RightTab, HTMLButtonElement | null>>>({});

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % RIGHT_TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + RIGHT_TABS.length) % RIGHT_TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = RIGHT_TABS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = RIGHT_TABS[nextIndex].id;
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

  const courtLabel =
    courtTypeFilter === "all"
      ? "All Courts"
      : courtTypeFilter === "indoor"
        ? "Indoor"
        : "Outdoor";

  const hasMoreMatches = matches.length < totalMatches;

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Left Bento Card: Top FIP Performers */}
      <section
        aria-labelledby="top-performers-heading"
        className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-hairline bg-surface xl:col-span-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline p-4 sm:p-5">
          <div>
            <h2
              id="top-performers-heading"
              className="text-base font-semibold tracking-tight text-ink"
            >
              Top FIP Performers
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Select up to 4 to pin on Trajectory
            </p>
          </div>
          <p className="font-mono text-[11px] tabular-nums text-ink-muted">
            {latestRankingDate ?? "Snapshot"}
          </p>
        </div>

        <div className="flex-1">
          {playersLoading ? (
            <RowsSkeleton
              rows={6}
              edgeToEdge
              label="Loading ranked Premier Padel performers"
            />
          ) : playersError ? (
            <div role="alert" className="p-5">
              <p className="text-sm text-error">
                Failed to load FIP performers: {playersError}
              </p>
              <button
                type="button"
                onClick={onRetryPlayers}
                className="mt-3 min-h-[44px] rounded-md border border-control bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
              >
                Retry Performers
              </button>
            </div>
          ) : topPerformers.length === 0 ? (
            <p className="p-5 text-sm text-ink-muted">
              No ranked player records available.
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
                    className={`flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-150 active:bg-surface-elevated sm:px-5 ${
                      isSelected
                        ? "bg-surface-elevated/60 text-ink"
                        : "bg-surface text-ink-muted hover:bg-surface-elevated/40 hover:text-ink"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`w-5 shrink-0 font-mono text-xs font-semibold tabular-nums ${
                          isLeader ? "text-volt" : "text-ink-muted"
                        }`}
                      >
                        {String(player.rank_position).padStart(2, "0")}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border font-mono text-[11px] font-semibold ${
                          isSelected
                            ? "border-court bg-surface-elevated text-court-bright"
                            : "border-hairline bg-surface text-ink-muted"
                        }`}
                      >
                        {getInitials(player.full_name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-ink">
                          {player.full_name}
                        </p>
                        <p className="truncate font-mono text-[11px] tabular-nums text-ink-muted">
                          {player.nationality} · {player.preferred_side === "left" ? "Reves" : "Drive"} ·{" "}
                          {player.win_rate_pct.toFixed(0)}% W ({player.matches_played}m)
                        </p>
                      </div>
                    </div>

                    {/* Right-side FIP Points Badge */}
                    <span
                      className={`shrink-0 rounded-md border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${
                        isLeader
                          ? "border-volt/60 bg-surface text-volt"
                          : "border-court bg-surface text-ink"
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

      {/* Right Bento Card: Compact Recent Matches / FIP Standings / Trajectory */}
      <section
        aria-labelledby="standings-matches-heading"
        className="flex min-w-0 flex-col rounded-lg border border-hairline bg-surface xl:col-span-7"
      >
        <div className="flex flex-col gap-3 border-b border-hairline p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
          <div>
            <h2
              id="standings-matches-heading"
              className="text-base font-semibold tracking-tight text-ink"
            >
              {rightTab === "matches"
                ? `Recent Matches (${matches.length} / ${totalMatches})`
                : rightTab === "standings"
                  ? "FIP Standings (Top 10)"
                  : "FIP Points Trajectory"}
            </h2>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted">
              {rightTab === "matches"
                ? `${courtLabel} · ${seasonFilter ? seasonFilter : "All Seasons"}`
                : rightTab === "standings"
                  ? "Official Premier Padel ranking snapshot"
                  : "Chronological FIP points across pinned players"}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Standings and match views"
            className="inline-flex w-full rounded-md border border-control bg-canvas p-0.5 sm:w-auto"
          >
            {RIGHT_TABS.map((tab, index) => {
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
                  className={`min-h-[44px] flex-1 rounded-xs px-2.5 text-xs font-medium transition-colors duration-150 sm:min-h-[40px] sm:flex-none ${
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
              <div className="min-h-[454px]">
                <RowsSkeleton
                  rows={8}
                  edgeToEdge
                  label="Loading match records for selected filters"
                />
              </div>
            ) : matchesError ? (
              <div role="alert" className="p-5">
                <p className="text-sm text-error">
                  Failed to load match history: {matchesError}
                </p>
                <button
                  type="button"
                  onClick={onRetryMatches}
                  className="mt-3 min-h-[44px] rounded-md border border-control bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
                >
                  Retry Match Log
                </button>
              </div>
            ) : matches.length === 0 ? (
              <div className="p-5">
                <p className="text-sm text-ink-muted">
                  No matches match the current court condition and season filters.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Stacked Cards */}
                <div className="divide-y divide-hairline md:hidden">
                  {matches.map((match) => {
                    const pairA = `${match.team_a_left.short_name} / ${match.team_a_right.short_name}`;
                    const pairB = `${match.team_b_left.short_name} / ${match.team_b_right.short_name}`;
                    return (
                      <article key={match.id} className="space-y-1.5 p-4">
                        <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-ink-muted">
                          <span>
                            {match.match_date} · {match.round_name}
                          </span>
                          <span className="uppercase">{match.court_type}</span>
                        </div>
                        <p className="text-xs text-ink-muted">{match.tournament_name}</p>
                        <div className="space-y-0.5 text-[13px]">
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

                {/* Desktop Dense Table */}
                <div className="hidden max-h-[385px] overflow-auto md:block">
                  <table className="w-full border-collapse text-left text-[12px]">
                    <thead className="sticky top-0 z-10 bg-canvas">
                      <tr className="border-b border-hairline text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                        <th scope="col" className="px-3.5 py-2.5">Date</th>
                        <th scope="col" className="px-3 py-2.5">Round</th>
                        <th scope="col" className="px-3.5 py-2.5">Matchup</th>
                        <th scope="col" className="px-3 py-2.5">Court</th>
                        <th scope="col" className="px-3.5 py-2.5 text-right">Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {matches.map((match) => {
                        const pairA = `${match.team_a_left.short_name} / ${match.team_a_right.short_name}`;
                        const pairB = `${match.team_b_left.short_name} / ${match.team_b_right.short_name}`;
                        return (
                          <tr
                            key={match.id}
                            className="transition-colors duration-150 hover:bg-surface-elevated"
                          >
                            <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] tabular-nums text-ink-muted">
                              {match.match_date}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-ink-muted">
                              {match.round_name}
                            </td>
                            <td className="px-3.5 py-2.5">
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
                                className={`inline-block rounded-xs border px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                                  match.court_type === "indoor"
                                    ? "border-court text-court-bright"
                                    : "border-control text-ink-muted"
                                }`}
                              >
                                {match.court_type}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-mono text-[12px] font-semibold tabular-nums text-ink">
                              {match.score}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {hasMoreMatches && (
                  <div className="border-t border-hairline px-4 py-3">
                    <button
                      type="button"
                      onClick={onLoadMoreMatches}
                      disabled={matchesLoadingMore}
                      className="min-h-[44px] rounded-md border border-control bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 enabled:hover:border-ink enabled:hover:bg-surface-elevated enabled:active:bg-hairline disabled:opacity-60"
                    >
                      {matchesLoadingMore ? "Loading More Matches..." : "Load 12 More Matches"}
                    </button>
                  </div>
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
            aria-label="Official FIP Standings table"
            className="flex-1 overflow-x-auto"
          >
            {playersLoading ? (
              <div className="p-4 sm:p-5">
                <RowsSkeleton rows={6} label="Loading FIP standings" />
              </div>
            ) : standingsRows.length === 0 ? (
              <div className="p-5">
                <p className="text-sm text-ink-muted">No standings data found.</p>
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-[12px]">
                <thead>
                  <tr className="border-b border-hairline bg-canvas text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    <th scope="col" className="px-3.5 py-2.5">Pos</th>
                    <th scope="col" className="px-3.5 py-2.5">Player</th>
                    <th scope="col" className="hidden px-3 py-2.5 sm:table-cell">Side</th>
                    <th scope="col" className="hidden px-3 py-2.5 text-right sm:table-cell">M</th>
                    <th scope="col" className="hidden px-3 py-2.5 text-right sm:table-cell">W</th>
                    <th scope="col" className="px-3 py-2.5 text-right">Win %</th>
                    <th scope="col" className="px-3.5 py-2.5 text-right">FIP Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {standingsRows.map((p) => (
                    <tr
                      key={p.id}
                      className="transition-colors duration-150 hover:bg-surface-elevated"
                    >
                      <td
                        className={`px-3.5 py-2.5 font-mono font-semibold tabular-nums ${
                          p.rank_position === 1 ? "text-volt" : "text-ink-muted"
                        }`}
                      >
                        {String(p.rank_position).padStart(2, "0")}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span className="font-semibold text-ink">{p.full_name}</span>
                        <span className="ml-2 font-mono text-[10px] text-ink-muted">
                          {p.nationality}
                        </span>
                      </td>
                      <td className="hidden px-3 py-2.5 font-mono text-[11px] uppercase text-ink-muted sm:table-cell">
                        {p.preferred_side === "left" ? "Reves" : "Drive"}
                      </td>
                      <td className="hidden px-3 py-2.5 text-right font-mono tabular-nums text-ink-muted sm:table-cell">
                        {p.matches_played}
                      </td>
                      <td className="hidden px-3 py-2.5 text-right font-mono tabular-nums text-ink sm:table-cell">
                        {p.matches_won}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-ink">
                        {p.win_rate_pct.toFixed(1)}%
                      </td>
                      <td
                        className={`px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums ${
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
            <div className="flex flex-wrap items-center gap-2">
              {activeTrajectoryPlayers.map((player, index) => (
                <span
                  key={player.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-hairline bg-canvas px-2 py-1 text-[12px] text-ink"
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

            <div className="mt-4 h-[290px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={trajectoryData}
                  margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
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
                      fontSize: 11,
                      fontFamily: "var(--font-jetbrains-mono)",
                    }}
                    tickLine={false}
                    axisLine={{ stroke: "var(--border-hairline)" }}
                    minTickGap={22}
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
                    width={52}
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
                        `${Number(value).toLocaleString("en-US")} pts`,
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
          </div>
        )}
      </section>
    </div>
  );
}
