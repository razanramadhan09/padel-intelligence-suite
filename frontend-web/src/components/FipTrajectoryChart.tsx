"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatInteger, type Language } from "@/lib/i18n";
import type { PlayerSummary } from "@/types/padel";

interface FipTrajectoryChartProps {
  data: Record<string, string | number>[];
  players: PlayerSummary[];
  seriesColors: string[];
  ptsUnit: string;
  lang: Language;
}

export function FipTrajectoryChart({
  data,
  players,
  seriesColors,
  ptsUnit,
  lang,
}: FipTrajectoryChartProps) {
  return (
    <div className="mt-4 h-[232px] w-full min-w-0 touch-pan-y sm:h-[288px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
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
            wrapperStyle={{ pointerEvents: "none" }}
            contentStyle={{
              backgroundColor: "var(--surface-elevated)",
              border: "1px solid var(--border-control)",
              borderRadius: "6px",
              fontSize: "12px",
              fontVariantNumeric: "tabular-nums",
              color: "var(--text-primary)",
            }}
            labelStyle={{
              color: "var(--text-secondary)",
              fontFamily: "var(--font-jetbrains-mono)",
              fontSize: "11px",
              marginBottom: "4px",
            }}
            formatter={(value: number, name: string) => {
              const matched = players.find((p) => p.player_code === name);
              return [
                `${formatInteger(Number(value), lang)} ${ptsUnit}`,
                matched ? matched.short_name : name,
              ];
            }}
          />
          {players.map((player, index) => (
            <Line
              key={player.player_code}
              type="monotone"
              dataKey={player.player_code}
              stroke={seriesColors[index % seriesColors.length]}
              strokeWidth={index === 0 ? 2.2 : 1.7}
              dot={data.length <= 2 ? { r: 3.5, strokeWidth: 0 } : false}
              activeDot={{ r: 4, strokeWidth: 0 }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
