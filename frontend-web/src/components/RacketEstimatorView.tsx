"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { RacketHeadDiagram } from "@/components/RacketHeadDiagram";
import { TelemetrySelect } from "@/components/TelemetrySelect";
import {
  fetchHealth,
  fetchPlayers,
  postRecommendRacket,
} from "@/lib/api";
import type {
  HealthResponse,
  PlayerSummary,
  PlaystyleArchetype,
  RacketRecommendResponse,
  SkillLevel,
} from "@/types/padel";

type InputMode = "pro_idol" | "playstyle";

interface PlaystyleOption {
  value: PlaystyleArchetype;
  shape: string;
  summary: string;
}

const PLAYSTYLE_OPTIONS: PlaystyleOption[] = [
  {
    value: "Aggressive Finisher",
    shape: "Diamond / Head-Heavy",
    summary: "High smash volume, net pressure, and rapid point finishing.",
  },
  {
    value: "Tactical Playmaker",
    shape: "Teardrop / Even Balance",
    summary: "All-court tempo control, volley placement, and break conversion.",
  },
  {
    value: "Defensive Wall",
    shape: "Round / Handle-Heavy",
    summary: "Low unforced errors, deep glass recoveries, and lob accuracy.",
  },
];

const SKILL_OPTIONS: { value: SkillLevel; label: string }[] = [
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
  { value: "pro", label: "Pro" },
];

export function RacketEstimatorView() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthStatus, setHealthStatus] = useState<"loading" | "connected" | "offline">("loading");
  const [healthTick, setHealthTick] = useState(0);

  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [playersLoading, setPlayersLoading] = useState(true);
  const [playersError, setPlayersError] = useState<string | null>(null);
  const [playersTick, setPlayersTick] = useState(0);

  const [inputMode, setInputMode] = useState<InputMode>("pro_idol");
  const [selectedPlayerId, setSelectedPlayerId] = useState<number | null>(null);
  const [selectedPlaystyle, setSelectedPlaystyle] =
    useState<PlaystyleArchetype>("Aggressive Finisher");
  const [skillLevel, setSkillLevel] = useState<SkillLevel>("advanced");
  const [armComfort, setArmComfort] = useState(false);

  const [recommendation, setRecommendation] =
    useState<RacketRecommendResponse | null>(null);
  const [recLoading, setRecLoading] = useState(true);
  const [recError, setRecError] = useState<string | null>(null);
  const [recTick, setRecTick] = useState(0);

  // 1. Health check
  useEffect(() => {
    const controller = new AbortController();
    setHealthStatus("loading");
    fetchHealth(controller.signal)
      .then((data) => {
        setHealth(data);
        setHealthStatus(data.status === "ok" ? "connected" : "offline");
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setHealth(null);
        setHealthStatus("offline");
      });
    return () => controller.abort();
  }, [healthTick]);

  // 2. Load pro player list
  useEffect(() => {
    const controller = new AbortController();
    setPlayersLoading(true);
    setPlayersError(null);
    fetchPlayers(controller.signal)
      .then((data) => {
        setPlayers(data.players);
        if (data.players.length > 0) {
          setSelectedPlayerId((prev) => prev ?? data.players[0].id);
        }
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setPlayersError(err instanceof Error ? err.message : "Failed to load players");
      })
      .finally(() => {
        if (!controller.signal.aborted) setPlayersLoading(false);
      });
    return () => controller.abort();
  }, [playersTick]);

  // 3. Request KMeans cluster classification & racket spec recommendation
  useEffect(() => {
    if (inputMode === "pro_idol" && selectedPlayerId === null) {
      return;
    }

    const controller = new AbortController();
    setRecLoading(true);
    setRecError(null);

    const payload =
      inputMode === "pro_idol"
        ? {
            player_id: selectedPlayerId ?? undefined,
            skill_level: skillLevel,
            arm_comfort_priority: armComfort,
          }
        : {
            preferred_playstyle: selectedPlaystyle,
            skill_level: skillLevel,
            arm_comfort_priority: armComfort,
          };

    postRecommendRacket(payload, controller.signal)
      .then((data) => {
        setRecommendation(data);
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setRecommendation(null);
        setRecError(err instanceof Error ? err.message : "Failed to estimate racket specs");
      })
      .finally(() => {
        if (!controller.signal.aborted) setRecLoading(false);
      });

    return () => controller.abort();
  }, [inputMode, selectedPlayerId, selectedPlaystyle, skillLevel, armComfort, recTick]);

  const telemetryChartData = useMemo(() => {
    if (!recommendation?.metrics) return [];
    const m = recommendation.metrics;
    const t = recommendation.tour_averages;
    return [
      { metric: "Winners", profile: m.avg_winners, tourAvg: t.avg_winners },
      { metric: "Smashes", profile: m.avg_smashes, tourAvg: t.avg_smashes },
      { metric: "Unforced Err", profile: m.avg_unforced_errors, tourAvg: t.avg_unforced_errors },
      { metric: "Def Saves", profile: m.avg_defensive_saves, tourAvg: t.avg_defensive_saves },
      { metric: "BP Saved", profile: m.avg_break_points_saved, tourAvg: t.avg_break_points_saved },
    ];
  }, [recommendation]);

  const handleSelectPeer = (peerId: number) => {
    setInputMode("pro_idol");
    setSelectedPlayerId(peerId);
  };

  const spec = recommendation?.racket_recommendation ?? null;

  return (
    <AppShell
      activeModule="racket-estimator"
      health={health}
      healthStatus={healthStatus}
      onRetryHealth={() => setHealthTick((t) => t + 1)}
    >
      {/* Page Header & Mode Switcher */}
      <header className="border-b border-[#27272A] bg-[#09090B] px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
              Module 02 / KMeans Playstyle Clustering
            </p>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-[#FAFAFA] sm:text-2xl">
              Racket &amp; Playstyle Estimator
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="Recommendation input mode"
            className="inline-flex rounded-md border border-[#71717A] bg-[#121215] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === "pro_idol"}
              onClick={() => setInputMode("pro_idol")}
              className={`min-h-[40px] rounded-xs px-3.5 text-xs font-medium transition-colors duration-150 ${
                inputMode === "pro_idol"
                  ? "bg-[#0284C7] font-semibold text-[#09090B]"
                  : "text-[#A1A1AA] hover:text-[#FAFAFA]"
              }`}
            >
              By Pro Idol
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === "playstyle"}
              onClick={() => setInputMode("playstyle")}
              className={`min-h-[40px] rounded-xs px-3.5 text-xs font-medium transition-colors duration-150 ${
                inputMode === "playstyle"
                  ? "bg-[#0284C7] font-semibold text-[#09090B]"
                  : "text-[#A1A1AA] hover:text-[#FAFAFA]"
              }`}
            >
              By Playstyle
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px]">
        {/* Input & Calibration Panel */}
        <section
          aria-label="Playstyle and calibration controls"
          className="border-b border-[#27272A] bg-[#121215] p-4 sm:p-5"
        >
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-end">
            {/* Primary Target Selector */}
            <div className="lg:col-span-7">
              {inputMode === "pro_idol" ? (
                <div>
                  <label
                    htmlFor="idol-player-select"
                    className="block text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]"
                  >
                    Reference Premier Padel Pro
                  </label>
                  {playersError ? (
                    <div className="mt-2 flex items-center gap-3">
                      <p className="text-xs text-[#FAFAFA]">{playersError}</p>
                      <button
                        type="button"
                        onClick={() => setPlayersTick((t) => t + 1)}
                        className="min-h-[44px] rounded-md border border-[#71717A] bg-[#09090B] px-3 text-xs font-medium text-[#FAFAFA]"
                      >
                        Retry Players
                      </button>
                    </div>
                  ) : (
                    <div className="mt-1">
                      <TelemetrySelect
                        id="idol-player-select"
                        value={selectedPlayerId ?? ""}
                        onChange={(e) => setSelectedPlayerId(Number(e.target.value))}
                        disabled={playersLoading || players.length === 0}
                      >
                        {players.map((p) => (
                          <option key={p.id} value={p.id}>
                            #{String(p.rank_position).padStart(2, "0")} {p.full_name} (
                            {p.preferred_side === "left" ? "Reves" : "Drive"} / {p.racket_brand})
                          </option>
                        ))}
                      </TelemetrySelect>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                    Target Tactical Cluster
                  </p>
                  <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {PLAYSTYLE_OPTIONS.map((option) => {
                      const active = selectedPlaystyle === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setSelectedPlaystyle(option.value)}
                          aria-pressed={active}
                          className={`min-h-[44px] rounded-md border p-3 text-left transition-colors duration-150 ${
                            active
                              ? "border-[#0284C7] bg-[#09090B] text-[#FAFAFA]"
                              : "border-[#27272A] bg-[#09090B]/60 text-[#A1A1AA] hover:border-[#71717A] hover:text-[#FAFAFA]"
                          }`}
                        >
                          <p className="text-[13px] font-semibold text-[#FAFAFA]">
                            {option.value}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-[#38BDF8]">
                            {option.shape}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Calibration: Skill Level + Arm Comfort */}
            <div className="flex flex-wrap items-end gap-4 lg:col-span-5 lg:justify-end">
              <fieldset>
                <legend className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                  Skill Calibration
                </legend>
                <div className="mt-1 inline-flex rounded-md border border-[#71717A] bg-[#09090B] p-0.5">
                  {SKILL_OPTIONS.map((opt) => {
                    const active = skillLevel === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setSkillLevel(opt.value)}
                        aria-pressed={active}
                        className={`min-h-[40px] rounded-xs px-3 text-xs font-medium transition-colors duration-150 ${
                          active
                            ? "bg-[#0284C7] font-semibold text-[#09090B]"
                            : "text-[#A1A1AA] hover:text-[#FAFAFA]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <label
                htmlFor="arm-comfort-checkbox"
                className="flex min-h-[44px] items-center gap-2.5 rounded-md border border-[#71717A] bg-[#09090B] px-3 py-2 text-xs font-medium text-[#FAFAFA] hover:border-[#FAFAFA]"
              >
                <input
                  id="arm-comfort-checkbox"
                  type="checkbox"
                  checked={armComfort}
                  onChange={(e) => setArmComfort(e.target.checked)}
                  className="h-4 w-4 accent-[#0284C7]"
                />
                <span>Arm Comfort (-5 g)</span>
              </label>
            </div>
          </div>
        </section>

        {/* Recommendation & Telemetry Body */}
        {recLoading ? (
          <section className="border-b border-[#27272A] bg-[#121215] p-5">
            <p className="text-sm text-[#A1A1AA]">
              Running KMeans playstyle clustering and computing ideal racket specifications...
            </p>
          </section>
        ) : recError ? (
          <section className="border-b border-[#27272A] bg-[#121215] p-5">
            <p className="text-sm text-[#FAFAFA]">
              Could not compute racket recommendation: {recError}
            </p>
            <button
              type="button"
              onClick={() => setRecTick((t) => t + 1)}
              className="mt-3 min-h-[44px] rounded-md border border-[#71717A] bg-[#09090B] px-3.5 text-xs font-medium text-[#FAFAFA] hover:bg-[#18181B]"
            >
              Retry Recommendation
            </button>
          </section>
        ) : !recommendation || !spec ? (
          <section className="border-b border-[#27272A] bg-[#121215] p-5">
            <p className="text-sm text-[#A1A1AA]">
              Select a pro player or playstyle preset above to generate racket engineering specs.
            </p>
          </section>
        ) : (
          <>
            {/* Asymmetric 7/5 Focal Panel: Racket Engineering Spec Sheet + Cluster Telemetry */}
            <section
              aria-labelledby="racket-spec-heading"
              className="grid grid-cols-1 divide-y divide-[#27272A] border-b border-[#27272A] bg-[#121215] xl:grid-cols-12 xl:divide-x xl:divide-y-0"
            >
              {/* Left (7 cols): Ideal Racket Specification Sheet */}
              <div className="min-w-0 p-4 sm:p-5 xl:col-span-7">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                      Recommended Racket Engineering Spec
                    </p>
                    <h2
                      id="racket-spec-heading"
                      className="mt-0.5 text-base font-semibold tracking-tight text-[#FAFAFA]"
                    >
                      {recommendation.playstyle_cluster} Profile
                    </h2>
                  </div>
                  <p className="font-mono text-xs tabular-nums text-[#A1A1AA]">
                    Cluster #{recommendation.cluster_id} | Confidence{" "}
                    <span className="text-[#FAFAFA]">
                      {recommendation.cluster_confidence_pct.toFixed(1)}%
                    </span>
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-[156px_1fr]">
                  <RacketHeadDiagram headShape={spec.head_shape} />

                  <div className="min-w-0 space-y-3">
                    {/* Primary 3 Specs */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                          Head Shape
                        </p>
                        <p className="mt-1 font-mono text-lg font-semibold text-[#A3E635]">
                          {spec.head_shape}
                        </p>
                      </div>
                      <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                          Weight Range
                        </p>
                        <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#FAFAFA]">
                          {spec.weight_range_g}
                        </p>
                      </div>
                      <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                          Balance Point
                        </p>
                        <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#FAFAFA]">
                          {spec.balance_point}
                        </p>
                        <p className="font-mono text-[11px] text-[#A1A1AA]">
                          {spec.balance_category}
                        </p>
                      </div>
                    </div>

                    {/* Material & Sweet Spot Table */}
                    <dl className="grid grid-cols-1 divide-y divide-[#27272A] rounded-md border border-[#27272A] bg-[#09090B] text-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                      <div className="p-2.5">
                        <dt className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                          Core Foam
                        </dt>
                        <dd className="mt-1 font-medium text-[#FAFAFA]">{spec.core_foam}</dd>
                      </div>
                      <div className="p-2.5">
                        <dt className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                          Face Layup
                        </dt>
                        <dd className="mt-1 font-medium text-[#FAFAFA]">
                          {spec.surface_material}
                        </dd>
                      </div>
                      <div className="p-2.5">
                        <dt className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                          Sweet Spot
                        </dt>
                        <dd className="mt-1 font-medium text-[#FAFAFA]">{spec.sweet_spot}</dd>
                      </div>
                    </dl>

                    {/* Rating Telemetry Bars */}
                    <div className="space-y-2 rounded-md border border-[#27272A] bg-[#09090B] p-3">
                      {[
                        { label: "Power Index", value: spec.power_rating },
                        { label: "Control Index", value: spec.control_rating },
                        { label: "Maneuverability", value: spec.maneuverability_rating },
                      ].map((bar) => (
                        <div key={bar.label}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#A1A1AA]">{bar.label}</span>
                            <span className="font-mono font-semibold tabular-nums text-[#FAFAFA]">
                              {bar.value} / 100
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full rounded-xs bg-[#27272A]">
                            <div
                              className="h-full rounded-xs bg-[#0284C7]"
                              style={{ width: `${bar.value}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2 border-t border-[#27272A] pt-3.5 text-xs">
                  <p className="text-[#FAFAFA]">{spec.tactical_summary}</p>
                  <p className="text-[#A1A1AA]">{spec.recommended_for}</p>
                  {recommendation.applied_adjustments.length > 0 && (
                    <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                        Applied Calibration Adjustments
                      </p>
                      <ul className="mt-1.5 space-y-1 text-xs text-[#FAFAFA]">
                        {recommendation.applied_adjustments.map((adj) => (
                          <li key={adj}>{adj}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              {/* Right (5 cols): Cluster Telemetry vs Tour Average */}
              <div className="min-w-0 p-4 sm:p-5 xl:col-span-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                      KMeans Feature Profile
                    </p>
                    <h2 className="mt-0.5 text-base font-semibold tracking-tight text-[#FAFAFA]">
                      {recommendation.reference_player
                        ? `${recommendation.reference_player.short_name} vs Tour Avg`
                        : `${recommendation.playstyle_cluster} Centroid vs Tour Avg`}
                    </h2>
                  </div>
                  <p className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                    Silhouette {recommendation.silhouette_score.toFixed(4)}
                  </p>
                </div>

                {recommendation.metrics && (
                  <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                    <div className="rounded-md border border-[#27272A] bg-[#09090B] p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                        W / UE Ratio
                      </p>
                      <p className="mt-1 text-sm font-semibold text-[#FAFAFA]">
                        {recommendation.metrics.winner_error_ratio.toFixed(2)}
                      </p>
                    </div>
                    <div className="rounded-md border border-[#27272A] bg-[#09090B] p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                        Lob Accuracy
                      </p>
                      <p className="mt-1 text-sm font-semibold text-[#FAFAFA]">
                        {recommendation.metrics.avg_lob_accuracy_pct.toFixed(1)}%
                      </p>
                    </div>
                    <div className="rounded-md border border-[#27272A] bg-[#09090B] p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                        Sample
                      </p>
                      <p className="mt-1 text-sm font-semibold text-[#FAFAFA]">
                        {recommendation.metrics.matches_analyzed > 0
                          ? `${recommendation.metrics.matches_analyzed}m`
                          : "Centroid"}
                      </p>
                    </div>
                  </div>
                )}

                <div className="mt-4 flex items-center gap-4 text-[11px] text-[#A1A1AA]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#0284C7]" aria-hidden="true" />
                    Selected Profile
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#A1A1AA]" aria-hidden="true" />
                    Tour Average
                  </span>
                </div>

                <div className="mt-2 h-[240px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={telemetryChartData}
                      margin={{ top: 8, right: 8, left: -12, bottom: 4 }}
                      barGap={5}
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
                        tick={{
                          fill: "#A1A1AA",
                          fontSize: 11,
                          fontFamily: "var(--font-jetbrains-mono)",
                        }}
                        tickLine={false}
                        axisLine={false}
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
                          name === "profile" ? "Selected Profile" : "Tour Average",
                        ]}
                      />
                      <Bar
                        dataKey="profile"
                        fill="#0284C7"
                        barSize={18}
                        radius={[2, 2, 0, 0]}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="tourAvg"
                        fill="#A1A1AA"
                        barSize={18}
                        radius={[2, 2, 0, 0]}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>

            {/* Same-Cluster Pro Peers */}
            <section
              aria-labelledby="cluster-peers-heading"
              className="bg-[#121215] p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                    Cluster Cohort
                  </p>
                  <h2
                    id="cluster-peers-heading"
                    className="mt-0.5 text-base font-semibold tracking-tight text-[#FAFAFA]"
                  >
                    Tour Pros in {recommendation.playstyle_cluster} Cluster
                  </h2>
                </div>
                <p className="text-xs text-[#A1A1AA]">
                  Select any player to inspect their telemetry
                </p>
              </div>

              {recommendation.matched_pro_players.length === 0 ? (
                <p className="mt-3 text-sm text-[#A1A1AA]">
                  No other pro players assigned to this cluster.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {recommendation.matched_pro_players.map((peer) => (
                    <button
                      key={peer.id}
                      type="button"
                      onClick={() => handleSelectPeer(peer.id)}
                      className="flex min-h-[44px] flex-col justify-between rounded-md border border-[#27272A] bg-[#09090B] p-3 text-left transition-colors duration-150 hover:border-[#0284C7] hover:bg-[#18181B]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-[#FAFAFA]">
                            {peer.full_name}
                          </p>
                          <p className="font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                            #{String(peer.rank_position).padStart(2, "0")} | {peer.nationality} |{" "}
                            {peer.preferred_side === "left" ? "Reves" : "Drive"} | {peer.racket_brand}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-xs tabular-nums text-[#38BDF8]">
                          {peer.cluster_confidence_pct.toFixed(0)}%
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between border-t border-[#27272A] pt-2 font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                        <span>Win {peer.avg_winners.toFixed(1)}</span>
                        <span>Smash {peer.avg_smashes.toFixed(1)}</span>
                        <span>UE {peer.avg_unforced_errors.toFixed(1)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
