"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface HeadToHeadChartRow {
  metric: string;
  pairA: number;
  pairB: number;
}

interface HeadToHeadBarChartProps {
  data: HeadToHeadChartRow[];
  pairALabel: string;
  pairBLabel: string;
  statScope: "avg" | "total";
  perMatchUnit: string;
  totalUnit: string;
}

interface AxisTickProps {
  x?: number;
  y?: number;
  payload?: { value?: string | number };
}

function splitAxisLabel(label: string): string[] {
  const words = label.trim().split(/\s+/);
  if (words.length <= 1 || label.length <= 7) return [label];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
}

function MultiLineXAxisTick({ x = 0, y = 0, payload }: AxisTickProps) {
  const lines = splitAxisLabel(String(payload?.value ?? ""));
  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={0}
        y={0}
        dy={12}
        textAnchor="middle"
        fill="var(--text-secondary)"
        fontSize={10}
      >
        {lines.map((line, index) => (
          <tspan key={index} x={0} dy={index === 0 ? 0 : 12}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}

export function HeadToHeadBarChart({
  data,
  pairALabel,
  pairBLabel,
  statScope,
  perMatchUnit,
  totalUnit,
}: HeadToHeadBarChartProps) {
  return (
    <div className="h-[220px] w-full min-w-0 touch-pan-y sm:h-[260px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 10, right: 16, left: -6, bottom: 4 }}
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
            height={36}
            padding={{ left: 14, right: 14 }}
            stroke="var(--text-secondary)"
            tick={<MultiLineXAxisTick />}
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
            wrapperStyle={{ pointerEvents: "none" }}
            contentStyle={{
              backgroundColor: "var(--surface-elevated)",
              border: "1px solid var(--border-control)",
              borderRadius: "6px",
              fontSize: "12px",
              fontVariantNumeric: "tabular-nums",
              color: "var(--text-primary)",
            }}
            formatter={(value: number, name: string) => [
              statScope === "avg"
                ? `${Number(value).toFixed(2)} ${perMatchUnit}`
                : `${Number(value)} ${totalUnit}`,
              name === "pairA" ? pairALabel : pairBLabel,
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
  );
}
