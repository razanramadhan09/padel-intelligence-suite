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
import type { PlayerSummary } from "@/types/padel";

interface FipTrendSectionProps {
  players: PlayerSummary[];
  latestRankingDate: string | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

const SERIES_COLORS = ["#0284C7", "#FAFAFA", "#A3E635", "#A1A1AA"];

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

export function FipTrendSection({
  players,
  latestRankingDate,
  loading,
  error,
  onRetry,
}: FipTrendSectionProps) {
  const topPlayers = useMemo(() => players.slice(0, 8), [players]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const activePlayerIds = useMemo(() => {
    if (selectedIds.length > 0) {
      return selectedIds.filter((id) => topPlayers.some((p) => p.id === id));
    }
    return topPlayers.slice(0, 4).map((p) => p.id);
  }, [selectedIds, topPlayers]);

  const activePlayers = useMemo(
    () =>
      activePlayerIds
        .map((id) => topPlayers.find((p) => p.id === id))
        .filter((p): p is PlayerSummary => Boolean(p)),
    [activePlayerIds, topPlayers],
  );

  const chartData = useMemo(() => {
    if (activePlayers.length === 0) return [];
    const byDate = new Map<string, Record<string, string | number>>();

    for (const player of activePlayers) {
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
  }, [activePlayers]);

  const togglePlayer = (playerId: number) => {
    setSelectedIds((prev) => {
      const current = prev.length > 0 ? prev : topPlayers.slice(0, 4).map((p) => p.id);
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

  if (loading) {
    return (
      <section
        aria-label="FIP ranking trends loading"
        className="border-b border-[#27272A] bg-[#121215] p-5"
      >
        <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
          FIP Ranking Trajectory
        </p>
        <p className="mt-2 text-sm text-[#A1A1AA]">
          Loading chronological FIP ranking snapshots from database...
        </p>
      </section>
    );
  }

  if (error) {
    return (
      <section
        aria-label="FIP ranking trends error"
        className="border-b border-[#27272A] bg-[#121215] p-5"
      >
        <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
          FIP Ranking Trajectory
        </p>
        <p className="mt-2 text-sm text-[#FAFAFA]">
          Failed to load FIP player rankings: {error}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 min-h-[44px] rounded-md border border-[#71717A] bg-[#09090B] px-3.5 text-xs font-medium text-[#FAFAFA] hover:bg-[#18181B]"
        >
          Retry Loading Rankings
        </button>
      </section>
    );
  }

  if (topPlayers.length === 0) {
    return (
      <section
        aria-label="FIP ranking trends empty"
        className="border-b border-[#27272A] bg-[#121215] p-5"
      >
        <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
          FIP Ranking Trajectory
        </p>
        <p className="mt-2 text-sm text-[#A1A1AA]">
          No player ranking snapshots found. Run data-pipeline/ingest.py to populate rankings.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="fip-trends-heading"
      className="grid grid-cols-1 divide-y divide-[#27272A] border-b border-[#27272A] bg-[#121215] xl:grid-cols-12 xl:divide-x xl:divide-y-0"
    >
      {/* Left: Chronological FIP Points Chart */}
      <div className="min-w-0 p-4 sm:p-5 xl:col-span-7">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
              FIP Race Standings
            </p>
            <h2
              id="fip-trends-heading"
              className="mt-0.5 text-base font-semibold tracking-tight text-[#FAFAFA]"
            >
              FIP Points Trajectory
            </h2>
          </div>
          <p className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
            Snapshot: {latestRankingDate ?? "N/A"}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {activePlayers.map((player, index) => {
            const color = SERIES_COLORS[index % SERIES_COLORS.length];
            return (
              <span
                key={player.id}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#27272A] bg-[#09090B] px-2 py-1 text-[12px] text-[#FAFAFA]"
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-xs"
                  style={{ backgroundColor: color }}
                />
                <span>{player.short_name}</span>
                <span className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                  #{player.rank_position}
                </span>
              </span>
            );
          })}
        </div>

        <div className="mt-4 h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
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
                tick={{ fill: "#A1A1AA", fontSize: 11, fontFamily: "var(--font-jetbrains-mono)" }}
                tickLine={false}
                axisLine={{ stroke: "#27272A" }}
                minTickGap={22}
              />
              <YAxis
                stroke="#A1A1AA"
                tick={{ fill: "#A1A1AA", fontSize: 11, fontFamily: "var(--font-jetbrains-mono)" }}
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
                  const matched = activePlayers.find((p) => p.player_code === name);
                  return [
                    `${Number(value).toLocaleString("en-US")} pts`,
                    matched ? matched.short_name : name,
                  ];
                }}
              />
              {activePlayers.map((player, index) => (
                <Line
                  key={player.player_code}
                  type="monotone"
                  dataKey={player.player_code}
                  stroke={SERIES_COLORS[index % SERIES_COLORS.length]}
                  strokeWidth={index === 0 ? 2.2 : 1.7}
                  dot={chartData.length <= 2 ? { r: 3.5, strokeWidth: 0 } : false}
                  activeDot={{ r: 4, strokeWidth: 0 }}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Right: Top 8 Interactive FIP Ladder */}
      <div className="min-w-0 p-4 sm:p-5 xl:col-span-5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
            Top 8 Tour Ladder
          </p>
          <p className="text-[11px] text-[#A1A1AA]">
            Select up to 4 to compare
          </p>
        </div>

        <div className="mt-3 divide-y divide-[#27272A] rounded-md border border-[#27272A] bg-[#09090B]">
          {topPlayers.map((player) => {
            const isSelected = activePlayerIds.includes(player.id);
            const seriesIndex = activePlayerIds.indexOf(player.id);
            const deltaPrefix = player.points_delta > 0 ? "+" : "";
            const isTopOne = player.rank_position === 1;

            return (
              <button
                key={player.id}
                type="button"
                onClick={() => togglePlayer(player.id)}
                aria-pressed={isSelected}
                className={`flex min-h-[44px] w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors duration-150 ${
                  isSelected
                    ? "bg-[#121215] text-[#FAFAFA]"
                    : "bg-[#09090B] text-[#A1A1AA] hover:bg-[#121215]/70 hover:text-[#FAFAFA]"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`w-6 shrink-0 font-mono text-xs font-semibold tabular-nums ${
                      isTopOne ? "text-[#A3E635]" : "text-[#A1A1AA]"
                    }`}
                  >
                    {String(player.rank_position).padStart(2, "0")}
                  </span>
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-xs border border-[#52525B]"
                    style={{
                      backgroundColor: isSelected
                        ? SERIES_COLORS[seriesIndex % SERIES_COLORS.length]
                        : "transparent",
                    }}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-[#FAFAFA]">
                      {player.full_name}
                    </p>
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                      {player.nationality} / {player.preferred_side === "left" ? "REVES" : "DRIVE"}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p className="font-mono text-[13px] font-semibold tabular-nums text-[#FAFAFA]">
                    {player.fip_points.toLocaleString("en-US")}
                  </p>
                  <p
                    className={`font-mono text-[11px] tabular-nums ${
                      player.points_delta > 0
                        ? "text-[#A3E635]"
                        : "text-[#A1A1AA]"
                    }`}
                  >
                    {deltaPrefix}
                    {player.points_delta.toLocaleString("en-US")}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
