"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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

const SERIES_COLORS = ["#0284C7", "#FAFAFA", "#A3E635", "#A1A1AA"];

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
        className="flex min-w-0 flex-col rounded-lg border border-[#27272A] bg-[#121215] p-4 sm:p-5 xl:col-span-5"
      >
        <div className="flex items-baseline justify-between gap-2 border-b border-[#27272A] pb-3.5">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
              FIP Race Leaders
            </p>
            <h2
              id="top-performers-heading"
              className="mt-0.5 text-base font-semibold tracking-tight text-[#FAFAFA]"
            >
              Top FIP Performers
            </h2>
          </div>
          <p className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
            {latestRankingDate ?? "Snapshot"}
          </p>
        </div>

        <div className="mt-3.5 flex-1">
          {playersLoading ? (
            <p className="text-sm text-[#A1A1AA]">
              Loading ranked Premier Padel performers...
            </p>
          ) : playersError ? (
            <div>
              <p className="text-sm text-[#FAFAFA]">
                Failed to load FIP performers: {playersError}
              </p>
              <button
                type="button"
                onClick={onRetryPlayers}
                className="mt-3 min-h-[44px] rounded-md border border-[#71717A] bg-[#09090B] px-3.5 text-xs font-medium text-[#FAFAFA] hover:bg-[#18181B]"
              >
                Retry Performers
              </button>
            </div>
          ) : topPerformers.length === 0 ? (
            <p className="text-sm text-[#A1A1AA]">
              No ranked player records available.
            </p>
          ) : (
            <div className="divide-y divide-[#27272A] rounded-md border border-[#27272A] bg-[#09090B]">
              {topPerformers.map((player) => {
                const isSelected = activeTrajectoryIds.includes(player.id);
                const isLeader = player.rank_position === 1;
                return (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => togglePerformer(player.id)}
                    aria-pressed={isSelected}
                    className={`flex min-h-[54px] w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors duration-150 ${
                      isSelected
                        ? "bg-[#121215] text-[#FAFAFA]"
                        : "bg-[#09090B] text-[#A1A1AA] hover:bg-[#121215]/70 hover:text-[#FAFAFA]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`w-5 shrink-0 font-mono text-xs font-semibold tabular-nums ${
                          isLeader ? "text-[#A3E635]" : "text-[#A1A1AA]"
                        }`}
                      >
                        {String(player.rank_position).padStart(2, "0")}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border font-mono text-[11px] font-semibold ${
                          isSelected
                            ? "border-[#0284C7] bg-[#18181B] text-[#38BDF8]"
                            : "border-[#27272A] bg-[#121215] text-[#A1A1AA]"
                        }`}
                      >
                        {getInitials(player.full_name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-[#FAFAFA]">
                          {player.full_name}
                        </p>
                        <p className="truncate font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                          {player.nationality} · {player.preferred_side === "left" ? "Reves" : "Drive"} ·{" "}
                          {player.win_rate_pct.toFixed(0)}% W ({player.matches_played}m)
                        </p>
                      </div>
                    </div>

                    {/* Right-side FIP Points Badge */}
                    <span
                      className={`shrink-0 rounded-md border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${
                        isLeader
                          ? "border-[#A3E635]/60 bg-[#121215] text-[#A3E635]"
                          : "border-[#0284C7]/70 bg-[#121215] text-[#FAFAFA]"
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
        className="flex min-w-0 flex-col rounded-lg border border-[#27272A] bg-[#121215] xl:col-span-7"
      >
        <div className="flex flex-col gap-3 border-b border-[#27272A] p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
              {rightTab === "matches"
                ? `Tournament Ledger (${courtLabel}${seasonFilter ? `, ${seasonFilter}` : ", All Seasons"})`
                : rightTab === "standings"
                  ? "Official FIP Ranking Table"
                  : "Chronological FIP Points"}
            </p>
            <h2
              id="standings-matches-heading"
              className="mt-0.5 text-base font-semibold tracking-tight text-[#FAFAFA]"
            >
              {rightTab === "matches"
                ? `Recent Matches (${matches.length} / ${totalMatches})`
                : rightTab === "standings"
                  ? "FIP Standings (Top 10)"
                  : "FIP Points Trajectory"}
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Standings and match views"
            className="inline-flex rounded-md border border-[#71717A] bg-[#09090B] p-0.5"
          >
            {(
              [
                { id: "matches", label: "Recent Matches" },
                { id: "standings", label: "FIP Standings" },
                { id: "trajectory", label: "Trajectory" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={rightTab === tab.id}
                onClick={() => setRightTab(tab.id)}
                className={`min-h-[38px] rounded-xs px-2.5 text-xs font-medium transition-colors duration-150 ${
                  rightTab === tab.id
                    ? "bg-[#0284C7] font-semibold text-[#09090B]"
                    : "text-[#A1A1AA] hover:text-[#FAFAFA]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab 1: Compact Recent Matches */}
        {rightTab === "matches" && (
          <div className="flex-1">
            {matchesLoading ? (
              <div className="p-5">
                <p className="text-sm text-[#A1A1AA]">
                  Loading match records for selected filters...
                </p>
              </div>
            ) : matchesError ? (
              <div className="p-5">
                <p className="text-sm text-[#FAFAFA]">
                  Failed to load match history: {matchesError}
                </p>
                <button
                  type="button"
                  onClick={onRetryMatches}
                  className="mt-3 min-h-[44px] rounded-md border border-[#71717A] bg-[#09090B] px-3.5 text-xs font-medium text-[#FAFAFA] hover:bg-[#18181B]"
                >
                  Retry Match Log
                </button>
              </div>
            ) : matches.length === 0 ? (
              <div className="p-5">
                <p className="text-sm text-[#A1A1AA]">
                  No matches match the current court condition and season filters.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Stacked Cards */}
                <div className="divide-y divide-[#27272A] md:hidden">
                  {matches.map((match) => {
                    const pairA = `${match.team_a_left.short_name} / ${match.team_a_right.short_name}`;
                    const pairB = `${match.team_b_left.short_name} / ${match.team_b_right.short_name}`;
                    return (
                      <article key={match.id} className="space-y-1.5 p-4">
                        <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                          <span>
                            {match.match_date} · {match.round_name}
                          </span>
                          <span className="uppercase">{match.court_type}</span>
                        </div>
                        <p className="text-xs text-[#A1A1AA]">{match.tournament_name}</p>
                        <div className="space-y-0.5 text-[13px]">
                          <p
                            className={
                              match.winner_team === "A"
                                ? "font-semibold text-[#A3E635]"
                                : "text-[#FAFAFA]"
                            }
                          >
                            {pairA}
                          </p>
                          <p
                            className={
                              match.winner_team === "B"
                                ? "font-semibold text-[#A3E635]"
                                : "text-[#FAFAFA]"
                            }
                          >
                            {pairB}
                          </p>
                        </div>
                        <p className="font-mono text-xs font-semibold tabular-nums text-[#FAFAFA]">
                          {match.score}
                        </p>
                      </article>
                    );
                  })}
                </div>

                {/* Desktop Dense Table */}
                <div className="hidden max-h-[385px] overflow-auto md:block">
                  <table className="w-full border-collapse text-left text-[12px]">
                    <thead className="sticky top-0 z-10 bg-[#09090B]">
                      <tr className="border-b border-[#27272A] text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                        <th scope="col" className="px-3.5 py-2.5">Date</th>
                        <th scope="col" className="px-3 py-2.5">Round</th>
                        <th scope="col" className="px-3.5 py-2.5">Matchup</th>
                        <th scope="col" className="px-3 py-2.5">Court</th>
                        <th scope="col" className="px-3.5 py-2.5 text-right">Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#27272A]">
                      {matches.map((match) => {
                        const pairA = `${match.team_a_left.short_name} / ${match.team_a_right.short_name}`;
                        const pairB = `${match.team_b_left.short_name} / ${match.team_b_right.short_name}`;
                        return (
                          <tr
                            key={match.id}
                            className="transition-colors duration-150 hover:bg-[#18181B]"
                          >
                            <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                              {match.match_date}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-[#A1A1AA]">
                              {match.round_name}
                            </td>
                            <td className="px-3.5 py-2.5">
                              <span
                                className={
                                  match.winner_team === "A"
                                    ? "font-semibold text-[#A3E635]"
                                    : "text-[#FAFAFA]"
                                }
                              >
                                {pairA}
                              </span>
                              <span className="mx-1.5 text-[#52525B]">vs</span>
                              <span
                                className={
                                  match.winner_team === "B"
                                    ? "font-semibold text-[#A3E635]"
                                    : "text-[#FAFAFA]"
                                }
                              >
                                {pairB}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5">
                              <span
                                className={`inline-block rounded-xs border px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                                  match.court_type === "indoor"
                                    ? "border-[#0284C7] text-[#38BDF8]"
                                    : "border-[#52525B] text-[#A1A1AA]"
                                }`}
                              >
                                {match.court_type}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-mono text-[12px] font-semibold tabular-nums text-[#FAFAFA]">
                              {match.score}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {hasMoreMatches && (
                  <div className="border-t border-[#27272A] px-4 py-3">
                    <button
                      type="button"
                      onClick={onLoadMoreMatches}
                      disabled={matchesLoadingMore}
                      className="min-h-[40px] rounded-md border border-[#71717A] bg-[#09090B] px-3.5 text-xs font-medium text-[#FAFAFA] hover:border-[#FAFAFA] hover:bg-[#18181B] disabled:opacity-60"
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
          <div className="flex-1 overflow-x-auto">
            {playersLoading ? (
              <div className="p-5">
                <p className="text-sm text-[#A1A1AA]">Loading FIP standings...</p>
              </div>
            ) : standingsRows.length === 0 ? (
              <div className="p-5">
                <p className="text-sm text-[#A1A1AA]">No standings data found.</p>
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-[12px]">
                <thead>
                  <tr className="border-b border-[#27272A] bg-[#09090B] text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                    <th scope="col" className="px-3.5 py-2.5">Pos</th>
                    <th scope="col" className="px-3.5 py-2.5">Player</th>
                    <th scope="col" className="px-3 py-2.5">Side</th>
                    <th scope="col" className="px-3 py-2.5 text-right">M</th>
                    <th scope="col" className="px-3 py-2.5 text-right">W</th>
                    <th scope="col" className="px-3 py-2.5 text-right">Win %</th>
                    <th scope="col" className="px-3.5 py-2.5 text-right">FIP Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272A]">
                  {standingsRows.map((p) => (
                    <tr
                      key={p.id}
                      className="transition-colors duration-150 hover:bg-[#18181B]"
                    >
                      <td
                        className={`px-3.5 py-2.5 font-mono font-semibold tabular-nums ${
                          p.rank_position === 1 ? "text-[#A3E635]" : "text-[#A1A1AA]"
                        }`}
                      >
                        {String(p.rank_position).padStart(2, "0")}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span className="font-semibold text-[#FAFAFA]">{p.full_name}</span>
                        <span className="ml-2 font-mono text-[10px] text-[#A1A1AA]">
                          {p.nationality}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] uppercase text-[#A1A1AA]">
                        {p.preferred_side === "left" ? "Reves" : "Drive"}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#A1A1AA]">
                        {p.matches_played}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#FAFAFA]">
                        {p.matches_won}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#FAFAFA]">
                        {p.win_rate_pct.toFixed(1)}%
                      </td>
                      <td
                        className={`px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums ${
                          p.rank_position === 1 ? "text-[#A3E635]" : "text-[#38BDF8]"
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
          <div className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              {activeTrajectoryPlayers.map((player, index) => (
                <span
                  key={player.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#27272A] bg-[#09090B] px-2 py-1 text-[12px] text-[#FAFAFA]"
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-xs"
                    style={{
                      backgroundColor: SERIES_COLORS[index % SERIES_COLORS.length],
                    }}
                  />
                  <span>{player.short_name}</span>
                  <span className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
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
                    stroke="#27272A"
                    strokeDasharray="2 2"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    stroke="#A1A1AA"
                    tick={{
                      fill: "#A1A1AA",
                      fontSize: 11,
                      fontFamily: "var(--font-jetbrains-mono)",
                    }}
                    tickLine={false}
                    axisLine={{ stroke: "#27272A" }}
                    minTickGap={22}
                  />
                  <YAxis
                    stroke="#A1A1AA"
                    tick={{
                      fill: "#A1A1AA",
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
                      backgroundColor: "#18181B",
                      border: "1px solid #3F3F46",
                      borderRadius: "6px",
                      fontSize: "12px",
                      color: "#FAFAFA",
                    }}
                    labelStyle={{
                      color: "#A1A1AA",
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
