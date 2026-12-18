"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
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
import { SpecSheetSkeleton } from "@/components/TelemetrySkeleton";
import { fetchPlayers, postRecommendRacket } from "@/lib/api";
import type {
  PlayerSummary,
  PlaystyleArchetype,
  RacketRecommendResponse,
  SkillLevel,
} from "@/types/padel";

type InputMode = "pro_idol" | "playstyle";

const INPUT_MODES: { id: InputMode; label: string }[] = [
  { id: "pro_idol", label: "By Pro Idol" },
  { id: "playstyle", label: "By Playstyle" },
];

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
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [playersLoading, setPlayersLoading] = useState(true);
  const [playersError, setPlayersError] = useState<string | null>(null);
  const [playersTick, setPlayersTick] = useState(0);

  const [inputMode, setInputMode] = useState<InputMode>("pro_idol");
  const modeTabRefs = useRef<Partial<Record<InputMode, HTMLButtonElement | null>>>({});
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

  // 1. Load pro player list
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

  // 2. Request KMeans cluster classification & racket spec recommendation
  useEffect(() => {
    if (inputMode === "pro_idol" && selectedPlayerId === null) {
      if (!playersLoading) {
        setRecLoading(false);
      }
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
  }, [inputMode, selectedPlayerId, playersLoading, selectedPlaystyle, skillLevel, armComfort, recTick]);

  const handleModeTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % INPUT_MODES.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + INPUT_MODES.length) % INPUT_MODES.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = INPUT_MODES.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      const nextMode = INPUT_MODES[nextIndex].id;
      setInputMode(nextMode);
      modeTabRefs.current[nextMode]?.focus();
    }
  };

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
    <AppShell activeModule="racket-estimator">
      {/* Page Header & Mode Switcher */}
      <header className="border-b border-hairline bg-canvas px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Module 02 / KMeans Playstyle Clustering
            </p>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
              Racket &amp; Playstyle Estimator
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="Recommendation input mode"
            className="inline-flex w-full rounded-md border border-control bg-surface p-0.5 sm:w-auto"
          >
            {INPUT_MODES.map((mode, idx) => {
              const selected = inputMode === mode.id;
              return (
                <button
                  key={mode.id}
                  ref={(el) => {
                    modeTabRefs.current[mode.id] = el;
                  }}
                  id={`racket-mode-tab-${mode.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="racket-mode-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setInputMode(mode.id)}
                  onKeyDown={(e) => handleModeTabKeyDown(e, idx)}
                  className={`min-h-[44px] flex-1 rounded-xs px-3.5 text-xs font-medium transition-colors duration-150 sm:min-h-[40px] sm:flex-none ${
                    selected
                      ? "bg-court font-semibold text-canvas hover:bg-court-bright active:bg-court-bright"
                      : "text-ink-muted hover:text-ink active:bg-surface-elevated"
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] space-y-4 p-4 sm:p-5">
        {/* Input & Calibration Panel */}
        <section
          id="racket-mode-panel"
          role="tabpanel"
          aria-labelledby={`racket-mode-tab-${inputMode}`}
          className="rounded-lg border border-hairline bg-surface p-4 sm:p-5"
        >
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-end">
            {/* Primary Target Selector */}
            <div className="lg:col-span-7">
              {inputMode === "pro_idol" ? (
                <div>
                  <label
                    htmlFor="idol-player-select"
                    className="block text-[11px] font-medium uppercase tracking-wider text-ink-muted"
                  >
                    Reference Premier Padel Pro
                  </label>
                  {playersError ? (
                    <div role="alert" className="mt-2 flex flex-wrap items-center gap-3">
                      <p className="text-xs text-error">{playersError}</p>
                      <button
                        type="button"
                        onClick={() => setPlayersTick((t) => t + 1)}
                        className="min-h-[44px] rounded-md border border-control bg-canvas px-3 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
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
                  <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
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
                          className={`min-h-[44px] rounded-md border p-3 text-left transition-colors duration-150 active:bg-surface-elevated ${
                            active
                              ? "border-court bg-canvas text-ink"
                              : "border-control bg-canvas text-ink-muted hover:border-ink hover:text-ink"
                          }`}
                        >
                          <p className="text-[13px] font-semibold text-ink">
                            {option.value}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-court-bright">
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
                <legend className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  Skill Calibration
                </legend>
                <div className="mt-1 inline-flex rounded-md border border-control bg-canvas p-0.5">
                  {SKILL_OPTIONS.map((opt) => {
                    const active = skillLevel === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setSkillLevel(opt.value)}
                        aria-pressed={active}
                        className={`min-h-[44px] rounded-xs px-3 text-xs font-medium transition-colors duration-150 sm:min-h-[40px] ${
                          active
                            ? "bg-court font-semibold text-canvas hover:bg-court-bright active:bg-court-bright"
                            : "text-ink-muted hover:text-ink active:bg-surface-elevated"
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
                className="flex min-h-[44px] items-center gap-2.5 rounded-md border border-control bg-canvas px-3 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink"
              >
                <input
                  id="arm-comfort-checkbox"
                  type="checkbox"
                  checked={armComfort}
                  onChange={(e) => setArmComfort(e.target.checked)}
                  className="h-4 w-4 accent-court"
                />
                <span>Arm Comfort (-5 g)</span>
              </label>
            </div>
          </div>
        </section>

        {/* Recommendation & Telemetry Body */}
        {recLoading ? (
          <SpecSheetSkeleton label="Running KMeans playstyle clustering and computing ideal racket specifications" />
        ) : recError ? (
          <section
            role="alert"
            className="rounded-lg border border-error/60 bg-surface p-5"
          >
            <p className="text-sm text-error">
              Could not compute racket recommendation: {recError}
            </p>
            <button
              type="button"
              onClick={() => setRecTick((t) => t + 1)}
              className="mt-3 min-h-[44px] rounded-md border border-control bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
            >
              Retry Recommendation
            </button>
          </section>
        ) : !recommendation || !spec ? (
          <section className="rounded-lg border border-hairline bg-surface p-5">
            <p className="text-sm text-ink-muted">
              Select a pro player or playstyle preset above to generate racket engineering specs.
            </p>
          </section>
        ) : (
          <>
            {/* Asymmetric 7/5 Bento Focal Panel: Racket Engineering Spec Sheet + Cluster Telemetry */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              {/* Left (7 cols): Ideal Racket Specification Sheet */}
              <section
                aria-labelledby="racket-spec-heading"
                className="min-w-0 rounded-lg border border-hairline bg-surface p-4 sm:p-5 xl:col-span-7"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                      Recommended Racket Engineering Spec
                    </p>
                    <h2
                      id="racket-spec-heading"
                      className="mt-0.5 text-base font-semibold tracking-tight text-ink"
                    >
                      {recommendation.playstyle_cluster} Profile
                    </h2>
                  </div>
                  <p className="font-mono text-xs tabular-nums text-ink-muted">
                    Cluster #{recommendation.cluster_id} | Confidence{" "}
                    <span className="text-ink">
                      {recommendation.cluster_confidence_pct.toFixed(1)}%
                    </span>
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-[156px_1fr]">
                  <RacketHeadDiagram headShape={spec.head_shape} />

                  <div className="min-w-0 space-y-3">
                    {/* Primary 3 Specs */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <div className="rounded-md border border-hairline bg-canvas p-3">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                          Head Shape
                        </p>
                        <p className="mt-1 font-mono text-lg font-semibold text-volt">
                          {spec.head_shape}
                        </p>
                      </div>
                      <div className="rounded-md border border-hairline bg-canvas p-3">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                          Weight Range
                        </p>
                        <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-ink">
                          {spec.weight_range_g}
                        </p>
                      </div>
                      <div className="rounded-md border border-hairline bg-canvas p-3">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                          Balance Point
                        </p>
                        <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink">
                          {spec.balance_point}
                        </p>
                        <p className="font-mono text-[11px] text-ink-muted">
                          {spec.balance_category}
                        </p>
                      </div>
                    </div>

                    {/* Material & Sweet Spot Table */}
                    <dl className="grid grid-cols-1 divide-y divide-hairline rounded-md border border-hairline bg-canvas text-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                      <div className="p-2.5">
                        <dt className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                          Core Foam
                        </dt>
                        <dd className="mt-1 font-medium text-ink">{spec.core_foam}</dd>
                      </div>
                      <div className="p-2.5">
                        <dt className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                          Face Layup
                        </dt>
                        <dd className="mt-1 font-medium text-ink">
                          {spec.surface_material}
                        </dd>
                      </div>
                      <div className="p-2.5">
                        <dt className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                          Sweet Spot
                        </dt>
                        <dd className="mt-1 font-medium text-ink">{spec.sweet_spot}</dd>
                      </div>
                    </dl>

                    {/* Rating Telemetry Bars */}
                    <div className="space-y-2 rounded-md border border-hairline bg-canvas p-3">
                      {[
                        { label: "Power Index", value: spec.power_rating },
                        { label: "Control Index", value: spec.control_rating },
                        { label: "Maneuverability", value: spec.maneuverability_rating },
                      ].map((bar) => (
                        <div key={bar.label}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-ink-muted">{bar.label}</span>
                            <span className="font-mono font-semibold tabular-nums text-ink">
                              {bar.value} / 100
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full rounded-xs bg-hairline">
                            <div
                              className="h-full rounded-xs bg-court"
                              style={{ width: `${bar.value}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2 border-t border-hairline pt-3.5 text-xs">
                  <p className="text-ink">{spec.tactical_summary}</p>
                  <p className="text-ink-muted">{spec.recommended_for}</p>
                  {recommendation.applied_adjustments.length > 0 && (
                    <div className="rounded-md border border-hairline bg-canvas p-3">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                        Applied Calibration Adjustments
                      </p>
                      <ul className="mt-1.5 space-y-1 text-xs text-ink">
                        {recommendation.applied_adjustments.map((adj) => (
                          <li key={adj}>{adj}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </section>

              {/* Right (5 cols): Cluster Telemetry vs Tour Average */}
              <section
                aria-labelledby="cluster-telemetry-heading"
                className="min-w-0 rounded-lg border border-hairline bg-surface p-4 sm:p-5 xl:col-span-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                      KMeans Feature Profile
                    </p>
                    <h2
                      id="cluster-telemetry-heading"
                      className="mt-0.5 text-base font-semibold tracking-tight text-ink"
                    >
                      {recommendation.reference_player
                        ? `${recommendation.reference_player.short_name} vs Tour Avg`
                        : `${recommendation.playstyle_cluster} Centroid vs Tour Avg`}
                    </h2>
                  </div>
                  <p className="font-mono text-[11px] tabular-nums text-ink-muted">
                    Silhouette {recommendation.silhouette_score.toFixed(4)}
                  </p>
                </div>

                {recommendation.metrics && (
                  <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                    <div className="rounded-md border border-hairline bg-canvas p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-ink-muted">
                        W / UE Ratio
                      </p>
                      <p className="mt-1 text-sm font-semibold text-ink">
                        {recommendation.metrics.winner_error_ratio.toFixed(2)}
                      </p>
                    </div>
                    <div className="rounded-md border border-hairline bg-canvas p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-ink-muted">
                        Lob Accuracy
                      </p>
                      <p className="mt-1 text-sm font-semibold text-ink">
                        {recommendation.metrics.avg_lob_accuracy_pct.toFixed(1)}%
                      </p>
                    </div>
                    <div className="rounded-md border border-hairline bg-canvas p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-ink-muted">
                        Sample
                      </p>
                      <p className="mt-1 text-sm font-semibold text-ink">
                        {recommendation.metrics.matches_analyzed > 0
                          ? `${recommendation.metrics.matches_analyzed}m`
                          : "Centroid"}
                      </p>
                    </div>
                  </div>
                )}

                <div className="mt-4 flex items-center gap-4 text-[11px] text-ink-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-court" aria-hidden="true" />
                    Selected Profile
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-ink-muted" aria-hidden="true" />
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
                          `${Number(value).toFixed(2)} / match`,
                          name === "profile" ? "Selected Profile" : "Tour Average",
                        ]}
                      />
                      <Bar
                        dataKey="profile"
                        fill="var(--accent-court)"
                        barSize={18}
                        radius={[2, 2, 0, 0]}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="tourAvg"
                        fill="var(--text-secondary)"
                        barSize={18}
                        radius={[2, 2, 0, 0]}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </div>

            {/* Same-Cluster Pro Peers */}
            <section
              aria-labelledby="cluster-peers-heading"
              className="rounded-lg border border-hairline bg-surface p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    Cluster Cohort
                  </p>
                  <h2
                    id="cluster-peers-heading"
                    className="mt-0.5 text-base font-semibold tracking-tight text-ink"
                  >
                    Tour Pros in {recommendation.playstyle_cluster} Cluster
                  </h2>
                </div>
                <p className="text-xs text-ink-muted">
                  Select any player to inspect their telemetry
                </p>
              </div>

              {recommendation.matched_pro_players.length === 0 ? (
                <p className="mt-3 text-sm text-ink-muted">
                  No other pro players assigned to this cluster.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {recommendation.matched_pro_players.map((peer) => (
                    <button
                      key={peer.id}
                      type="button"
                      onClick={() => handleSelectPeer(peer.id)}
                      className="flex min-h-[44px] flex-col justify-between rounded-md border border-control bg-canvas p-3 text-left transition-colors duration-150 hover:border-court hover:bg-surface-elevated active:bg-hairline"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-ink">
                            {peer.full_name}
                          </p>
                          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                            #{String(peer.rank_position).padStart(2, "0")} | {peer.nationality} |{" "}
                            {peer.preferred_side === "left" ? "Reves" : "Drive"} | {peer.racket_brand}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-xs tabular-nums text-court-bright">
                          {peer.cluster_confidence_pct.toFixed(0)}%
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between border-t border-hairline pt-2 font-mono text-[11px] tabular-nums text-ink-muted">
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
