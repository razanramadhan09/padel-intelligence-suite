"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AlertCircle } from "lucide-react";
import { motion } from "motion/react";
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
import { useHealth } from "@/components/HealthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { MotionCard } from "@/components/MotionCard";
import { RacketHeadDiagram } from "@/components/RacketHeadDiagram";
import { TelemetryPagination } from "@/components/TelemetryPagination";
import { TelemetrySelect } from "@/components/TelemetrySelect";
import { RowsSkeleton, SpecSheetSkeleton } from "@/components/TelemetrySkeleton";
import { WidgetErrorBoundary } from "@/components/WidgetErrorBoundary";
import { WordReveal } from "@/components/WordReveal";
import { fetchPlayers, postRecommendRacket } from "@/lib/api";
import {
  translateAdjustment,
  translateApiError,
  translateBalanceCategory,
  translateBalancePoint,
  translateCluster,
  translateClusterShape,
  translateCoreFoam,
  translateHeadShape,
  translateRecommendedFor,
  translateSkillLabel,
  translateSurfaceMaterial,
  translateSweetSpot,
  translateTacticalSummary,
} from "@/lib/i18n";
import type {
  PlayerSummary,
  PlaystyleArchetype,
  RacketRecommendResponse,
  SkillLevel,
} from "@/types/padel";

type InputMode = "pro_idol" | "playstyle";

const INPUT_MODE_IDS: InputMode[] = ["pro_idol", "playstyle"];

const PLAYSTYLE_VALUES: PlaystyleArchetype[] = [
  "Aggressive Finisher",
  "Tactical Playmaker",
  "Defensive Wall",
];

const SKILL_VALUES: SkillLevel[] = ["intermediate", "advanced", "pro"];
const RACKET_STORAGE_KEY = "padel-racket-state-v1";
const PEERS_PAGE_SIZE = 5;

interface SavedRacketState {
  inputMode?: InputMode;
  selectedPlayerId?: number | null;
  selectedPlaystyle?: PlaystyleArchetype;
  skillLevel?: SkillLevel;
  armComfort?: boolean;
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

export function RacketEstimatorView() {
  const { lang, t } = useLanguage();
  const { connectedEpoch } = useHealth();
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [playersLoading, setPlayersLoading] = useState(true);
  const [playersError, setPlayersError] = useState<string | null>(null);
  const [playersTick, setPlayersTick] = useState(0);

  const [inputMode, setInputMode] = useState<InputMode>("pro_idol");
  const modeTabRefs = useRef<Partial<Record<InputMode, HTMLButtonElement | null>>>({});
  const specSectionRef = useRef<HTMLDivElement | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<number | null>(null);
  const [selectedPlaystyle, setSelectedPlaystyle] =
    useState<PlaystyleArchetype>("Aggressive Finisher");
  const [skillLevel, setSkillLevel] = useState<SkillLevel>("advanced");
  const [armComfort, setArmComfort] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const [recommendation, setRecommendation] =
    useState<RacketRecommendResponse | null>(null);
  const [recLoading, setRecLoading] = useState(true);
  const [recError, setRecError] = useState<string | null>(null);
  const [recTick, setRecTick] = useState(0);
  const [peersPage, setPeersPage] = useState(1);

  useEffect(() => {
    if (connectedEpoch === 0) return;
    if (playersError) setPlayersTick((n) => n + 1);
    if (recError) setRecTick((n) => n + 1);
  }, [connectedEpoch]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(RACKET_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedRacketState;
        if (parsed.inputMode === "pro_idol" || parsed.inputMode === "playstyle") {
          setInputMode(parsed.inputMode);
        }
        if (typeof parsed.selectedPlayerId === "number") {
          setSelectedPlayerId(parsed.selectedPlayerId);
        }
        if (
          parsed.selectedPlaystyle &&
          PLAYSTYLE_VALUES.includes(parsed.selectedPlaystyle)
        ) {
          setSelectedPlaystyle(parsed.selectedPlaystyle);
        }
        if (parsed.skillLevel && SKILL_VALUES.includes(parsed.skillLevel)) {
          setSkillLevel(parsed.skillLevel);
        }
        if (typeof parsed.armComfort === "boolean") {
          setArmComfort(parsed.armComfort);
        }
      }
    } catch {
      // Ignore storage access errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: SavedRacketState = {
        inputMode,
        selectedPlayerId,
        selectedPlaystyle,
        skillLevel,
        armComfort,
      };
      window.sessionStorage.setItem(RACKET_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage write errors
    }
  }, [hydrated, inputMode, selectedPlayerId, selectedPlaystyle, skillLevel, armComfort]);

  // 1. Load pro player list
  useEffect(() => {
    const controller = new AbortController();
    setPlayersLoading(true);
    setPlayersError(null);
    fetchPlayers(controller.signal)
      .then((data) => {
        setPlayers(data.players);
        if (data.players.length > 0) {
          setSelectedPlayerId((prev) =>
            prev !== null && data.players.some((p) => p.id === prev)
              ? prev
              : data.players[0].id,
          );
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

  // 2. Request cluster classification & racket spec recommendation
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
      nextIndex = (currentIndex + 1) % INPUT_MODE_IDS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + INPUT_MODE_IDS.length) % INPUT_MODE_IDS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = INPUT_MODE_IDS.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      const nextMode = INPUT_MODE_IDS[nextIndex];
      setInputMode(nextMode);
      modeTabRefs.current[nextMode]?.focus();
    }
  };

  const telemetryChartData = useMemo(() => {
    if (!recommendation?.metrics) return [];
    const m = recommendation.metrics;
    const tour = recommendation.tour_averages;
    return [
      { metric: t.racket.metricWinners, profile: m.avg_winners, tourAvg: tour.avg_winners },
      { metric: t.racket.metricSmashes, profile: m.avg_smashes, tourAvg: tour.avg_smashes },
      { metric: t.racket.metricUnforcedErr, profile: m.avg_unforced_errors, tourAvg: tour.avg_unforced_errors },
      { metric: t.racket.metricDefSaves, profile: m.avg_defensive_saves, tourAvg: tour.avg_defensive_saves },
      { metric: t.racket.metricBpSaved, profile: m.avg_break_points_saved, tourAvg: tour.avg_break_points_saved },
    ];
  }, [recommendation, t]);

  const inputModes: { id: InputMode; label: string }[] = [
    { id: "pro_idol", label: t.racket.modeProIdol },
    { id: "playstyle", label: t.racket.modePlaystyle },
  ];

  const handleSelectPeer = (peerId: number) => {
    setInputMode("pro_idol");
    setSelectedPlayerId(peerId);
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    specSectionRef.current?.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
      block: "start",
    });
  };

  const spec = recommendation?.racket_recommendation ?? null;
  const allPeers = recommendation?.matched_pro_players ?? [];
  const totalPeersPages = Math.max(1, Math.ceil(allPeers.length / PEERS_PAGE_SIZE));
  const safePeersPage = Math.min(peersPage, totalPeersPages);
  const paginatedPeers = useMemo(() => {
    const start = (safePeersPage - 1) * PEERS_PAGE_SIZE;
    return allPeers.slice(start, start + PEERS_PAGE_SIZE);
  }, [allPeers, safePeersPage]);

  useEffect(() => {
    setPeersPage(1);
  }, [recommendation?.cluster_id, recommendation?.reference_player?.id]);

  return (
    <AppShell activeModule="racket-estimator">
      {/* Command Header */}
      <header className="border-b border-hairline bg-canvas">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-5 sm:px-6 lg:px-8">
          <WordReveal
            as="h1"
            text={t.racket.title}
            className="text-balance font-display text-2xl font-bold uppercase leading-tight tracking-wide text-ink sm:text-3xl"
          />
          <p className="max-w-prose text-xs text-ink-muted sm:text-sm">
            {t.racket.emptyRec}
          </p>
        </div>
      </header>

      {/* Master-Detail Bento Workspace */}
      <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        {/* Top Row (4 : 8): Configuration Panel + Racket Technical Spec Sheet */}
        <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12 lg:items-stretch">
          {/* Left Master Panel (4 cols): Configuration */}
          <MotionCard
            as="aside"
            immediate
            className="flex flex-col justify-between gap-5 rounded-lg border border-hairline bg-surface p-4 sm:p-5 lg:col-span-4 lg:p-6"
          >
            <div className="space-y-5">
              {/* Mode Switcher */}
              <div>
                <p className="mb-1.5 text-[0.6875rem] font-medium uppercase leading-none tracking-wider text-ink-muted">
                  {t.racket.modeAria}
                </p>
                <div
                  role="tablist"
                  aria-label={t.racket.modeAria}
                  className="grid h-11 w-full grid-cols-2 items-center gap-1"
                >
                  {inputModes.map((mode, idx) => {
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
                        className={`relative inline-flex h-11 items-center justify-center rounded-full px-3 text-xs transition-colors duration-150 ${
                          selected
                            ? "font-semibold text-canvas"
                            : "font-medium text-ink-muted hover:text-ink"
                        }`}
                      >
                        {selected && (
                          <motion.span
                            layoutId="racket-mode-pill"
                            aria-hidden="true"
                            transition={{
                              type: "spring",
                              stiffness: 420,
                              damping: 32,
                              mass: 0.85,
                            }}
                            className="absolute inset-x-0 inset-y-1 rounded-full bg-court"
                          />
                        )}
                        <span className="relative z-10 truncate">{mode.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Input Mode Panel */}
              <div
                id="racket-mode-panel"
                role="tabpanel"
                aria-labelledby={`racket-mode-tab-${inputMode}`}
              >
                {inputMode === "pro_idol" ? (
                  <div>
                    <label
                      htmlFor="idol-player-select"
                      className="mb-1.5 block text-[0.6875rem] font-medium uppercase leading-none tracking-wider text-ink-muted"
                    >
                      {t.racket.proIdolLabel}
                    </label>
                    {playersError ? (
                      <div role="alert" className="mt-2 border-l-2 border-error py-1 pl-3">
                        <div className="flex items-start gap-2">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                          <p className="text-xs text-error">{translateApiError(playersError, lang)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPlayersTick((tick) => tick + 1)}
                          className="mt-2.5 min-h-[44px] rounded-md border border-control bg-canvas px-3 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
                        >
                          {t.racket.retryPlayers}
                        </button>
                      </div>
                    ) : (
                      <TelemetrySelect
                        id="idol-player-select"
                        value={selectedPlayerId ?? ""}
                        onChange={(e) => setSelectedPlayerId(Number(e.target.value))}
                        disabled={playersLoading || players.length === 0}
                      >
                        {players.length === 0 ? (
                          <option value="">{t.common.loadingPlayers}</option>
                        ) : (
                          players.map((p) => (
                            <option key={p.id} value={p.id}>
                              #{String(p.rank_position).padStart(2, "0")} {p.full_name} (
                              {p.preferred_side === "left" ? t.common.reves : t.common.drive} / {p.racket_brand})
                            </option>
                          ))
                        )}
                      </TelemetrySelect>
                    )}
                  </div>
                ) : (
                  <div>
                    <p className="mb-1.5 text-[0.6875rem] font-medium uppercase leading-none tracking-wider text-ink-muted">
                      {t.racket.targetClusterLabel}
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      {PLAYSTYLE_VALUES.map((clusterVal) => {
                        const active = selectedPlaystyle === clusterVal;
                        return (
                          <button
                            key={clusterVal}
                            type="button"
                            onClick={() => setSelectedPlaystyle(clusterVal)}
                            aria-pressed={active}
                            className={`min-h-[48px] rounded-md border p-3 text-left transition-[transform,border-color,color] duration-150 [@media(hover:hover)]:hover:-translate-y-0.5 active:translate-y-0 active:bg-surface-elevated ${
                              active
                                ? "border-court bg-canvas text-ink"
                                : "border-control bg-canvas/50 text-ink-muted hover:border-ink hover:text-ink"
                            }`}
                          >
                            <p className="text-sm font-semibold text-ink">
                              {translateCluster(clusterVal, lang)}
                            </p>
                            <p className="mt-0.5 font-mono text-[0.6875rem] text-court-bright">
                              {translateClusterShape(clusterVal, lang)}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Skill Level Calibration */}
              <div className="border-t border-hairline pt-4">
                <span
                  id="skill-level-label"
                  className="mb-1.5 block text-[0.6875rem] font-medium uppercase leading-none tracking-wider text-ink-muted"
                >
                  {t.racket.skillLabel}
                </span>
                <div
                  role="group"
                  aria-labelledby="skill-level-label"
                  className="grid h-11 w-full grid-cols-3 items-center gap-1"
                >
                  {SKILL_VALUES.map((val) => {
                    const active = skillLevel === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setSkillLevel(val)}
                        aria-pressed={active}
                        className={`relative inline-flex h-11 items-center justify-center rounded-full px-2 text-xs transition-colors duration-150 ${
                          active
                            ? "font-semibold text-canvas"
                            : "font-medium text-ink-muted hover:text-ink"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="racket-skill-pill"
                            aria-hidden="true"
                            transition={{
                              type: "spring",
                              stiffness: 420,
                              damping: 32,
                              mass: 0.85,
                            }}
                            className="absolute inset-x-0 inset-y-1 rounded-full bg-court"
                          />
                        )}
                        <span className="relative z-10 truncate">
                          {translateSkillLabel(val, lang)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Arm Comfort Toggle */}
              <label
                htmlFor="arm-comfort-checkbox"
                className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-md border border-control bg-canvas px-3.5 py-2.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink focus-within:border-court-bright active:bg-surface-elevated"
              >
                <span>{t.racket.armComfort}</span>
                <input
                  id="arm-comfort-checkbox"
                  type="checkbox"
                  checked={armComfort}
                  onChange={(e) => setArmComfort(e.target.checked)}
                  className="h-4 w-4 shrink-0 accent-court"
                />
              </label>
            </div>

            {/* Reference Player / Model Readout Footer */}
            {recommendation && (
              <div className="rounded-md border border-hairline bg-canvas p-3.5">
                <div className="flex items-center justify-between gap-2 text-[0.6875rem] uppercase tracking-wider tabular-nums text-ink-muted">
                  <span>{t.racket.clusterWord} #{recommendation.cluster_id}</span>
                  <span className="font-mono font-semibold tabular-nums text-volt">
                    {recommendation.cluster_confidence_pct.toFixed(1)}%
                  </span>
                </div>
                <p className="mt-1 truncate text-sm font-semibold text-ink">
                  {recommendation.reference_player
                    ? recommendation.reference_player.full_name
                    : translateCluster(recommendation.playstyle_cluster, lang)}
                </p>
                <p className="mt-0.5 truncate font-mono text-[0.6875rem] tracking-tight tabular-nums text-ink-muted">
                  {recommendation.reference_player
                    ? `#${String(recommendation.reference_player.rank_position).padStart(2, "0")} · ${recommendation.reference_player.nationality} · ${recommendation.reference_player.racket_brand}`
                    : `${t.racket.silhouetteWord} ${recommendation.silhouette_score.toFixed(4)}`}
                </p>
              </div>
            )}
          </MotionCard>

          {/* Right Primary Panel (8 cols): Racket Technical Spec Sheet */}
          <div
            ref={specSectionRef}
            className="min-w-0 scroll-mt-20 lg:col-span-8"
          >
            {recLoading ? (
              <SpecSheetSkeleton label={t.racket.loadingSpec} />
            ) : recError ? (
              <section
                role="alert"
                className="h-full rounded-lg border border-error/60 bg-surface p-4 sm:p-5 lg:p-6"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                  <p className="text-sm text-error">
                    {t.racket.recErrorPrefix}: {translateApiError(recError, lang)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRecTick((tick) => tick + 1)}
                  className="mt-3 min-h-[44px] rounded-md border border-control bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
                >
                  {t.racket.retryRec}
                </button>
              </section>
            ) : !recommendation || !spec ? (
              <section className="h-full rounded-lg border border-hairline bg-surface p-4 sm:p-5 lg:p-6">
                <p className="max-w-prose text-sm leading-relaxed text-ink-muted">{t.racket.emptyRec}</p>
              </section>
            ) : (
              <MotionCard
                as="section"
                ariaLabelledBy="racket-spec-heading"
                immediate
                className="flex h-full flex-col justify-between rounded-lg border border-hairline bg-surface p-4 sm:p-5 lg:p-6"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-4">
                    <h2
                      id="racket-spec-heading"
                      className="text-balance text-sm font-medium leading-snug tracking-tight text-ink sm:text-base"
                    >
                      {translateCluster(recommendation.playstyle_cluster, lang)}{" "}
                      {t.racket.specSheetSuffix}
                    </h2>
                    <span className="rounded-md border border-hairline bg-canvas px-2.5 py-1 font-mono text-xs tracking-tight tabular-nums text-ink-muted">
                      {t.racket.clusterWord} #{recommendation.cluster_id} · {t.racket.confidenceWord}{" "}
                      <strong className="font-semibold text-volt">
                        {recommendation.cluster_confidence_pct.toFixed(1)}%
                      </strong>
                    </span>
                  </div>

                  {/* Full-Width 3 Technical Spec Strip (Hairline-Divided, No Nested Boxes) */}
                  <dl className="grid grid-cols-1 divide-y divide-hairline border-b border-hairline sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                    <div className="py-3.5 sm:pr-4">
                      <dt className="text-[0.6875rem] font-medium uppercase leading-none tracking-wider text-ink-muted">
                        {t.racket.headShape}
                      </dt>
                      <dd className="mt-1.5 font-display text-2xl font-bold uppercase leading-none tracking-wide text-volt">
                        {translateHeadShape(spec.head_shape, lang)}
                      </dd>
                    </div>
                    <div className="py-3.5 sm:px-4">
                      <dt className="text-[0.6875rem] font-medium uppercase leading-none tracking-wider text-ink-muted">
                        {t.racket.weightRange}
                      </dt>
                      <dd className="mt-1.5 font-display text-2xl font-bold leading-none tracking-tight tabular-nums text-ink">
                        {spec.weight_range_g}
                      </dd>
                    </div>
                    <div className="py-3.5 sm:pl-4">
                      <dt className="text-[0.6875rem] font-medium uppercase leading-none tracking-wider text-ink-muted">
                        {t.racket.balancePoint}
                      </dt>
                      <dd className="mt-1.5 font-mono text-base font-semibold leading-tight tracking-tight tabular-nums text-ink">
                        {translateBalancePoint(spec.balance_point, lang)}
                      </dd>
                      <dd className="mt-0.5 font-mono text-[0.6875rem] text-ink-muted">
                        {translateBalanceCategory(spec.balance_category, lang)}
                      </dd>
                    </div>
                  </dl>

                  {/* Balanced Diagram + Materials & Rating Bars Split */}
                  <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-[196px_minmax(0,1fr)] md:items-stretch">
                    <div className="flex items-center justify-center rounded-md border border-hairline bg-canvas p-3">
                      <RacketHeadDiagram headShape={spec.head_shape} />
                    </div>

                    <div className="flex min-w-0 flex-col justify-between gap-4">
                      {/* Material & Sweet Spot Key-Value List */}
                      <dl className="divide-y divide-hairline border-y border-hairline text-xs">
                        <div className="flex items-baseline justify-between gap-3 py-2.5">
                          <dt className="shrink-0 text-[0.6875rem] font-medium uppercase tracking-wider text-ink-muted">
                            {t.racket.coreFoam}
                          </dt>
                          <dd className="min-w-0 break-words text-right font-medium text-ink">
                            {translateCoreFoam(spec.core_foam, lang)}
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-3 py-2.5">
                          <dt className="shrink-0 text-[0.6875rem] font-medium uppercase tracking-wider text-ink-muted">
                            {t.racket.faceLayup}
                          </dt>
                          <dd className="min-w-0 break-words text-right font-medium text-ink">
                            {translateSurfaceMaterial(spec.surface_material, lang)}
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-3 py-2.5">
                          <dt className="shrink-0 text-[0.6875rem] font-medium uppercase tracking-wider text-ink-muted">
                            {t.racket.sweetSpot}
                          </dt>
                          <dd className="min-w-0 break-words text-right font-medium text-ink">
                            {translateSweetSpot(spec.sweet_spot, lang)}
                          </dd>
                        </div>
                      </dl>

                      {/* Rating Telemetry Bars */}
                      <div className="space-y-3">
                        {[
                          { label: t.racket.powerIndex, value: spec.power_rating },
                          { label: t.racket.controlIndex, value: spec.control_rating },
                          { label: t.racket.maneuverability, value: spec.maneuverability_rating },
                        ].map((bar) => (
                          <div key={bar.label}>
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-ink-muted">{bar.label}</span>
                              <span className="font-mono font-semibold tracking-tight tabular-nums text-ink">
                                {bar.value} / 100
                              </span>
                            </div>
                            <div
                              data-bar-track
                              className="mt-1.5 h-1.5 w-full overflow-hidden rounded-sm bg-canvas"
                            >
                              <div
                                data-bar-fill
                                className="h-full rounded-sm bg-court"
                                style={{ width: `${bar.value}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Tactical Summary & Adjustments */}
                <div className="mt-5 max-w-prose space-y-2 border-t border-hairline pt-4">
                  <p className="text-sm leading-relaxed text-ink sm:text-base">
                    {translateTacticalSummary(spec.tactical_summary, lang)}
                  </p>
                  <p className="text-sm leading-relaxed text-ink-muted">
                    {translateRecommendedFor(spec.recommended_for, lang)}
                  </p>
                  {recommendation.applied_adjustments.length > 0 && (
                    <div className="mt-3 border-l-2 border-court pl-3">
                      <p className="text-[0.6875rem] font-medium uppercase tracking-wider text-ink-muted">
                        {t.racket.appliedAdjustments}
                      </p>
                      <ul className="mt-1 space-y-1 text-sm leading-relaxed text-ink">
                        {recommendation.applied_adjustments.map((adj) => (
                          <li key={adj}>{translateAdjustment(adj, lang)}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </MotionCard>
            )}
          </div>
        </div>

        {/* Bottom Analytical Bento Row (7 : 5): Attribute Distribution Chart + Similar Tour Pro Peers */}
        {recLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12 lg:items-stretch">
            <div className="rounded-lg border border-hairline bg-surface p-4 sm:p-5 lg:col-span-7 lg:p-6">
              <div className="flex items-center justify-between gap-2 border-b border-hairline pb-4">
                <div className="h-5 w-48 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
                <div className="h-4 w-24 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="h-16 rounded-md border border-hairline bg-canvas motion-safe:animate-pulse" />
                <div className="h-16 rounded-md border border-hairline bg-canvas motion-safe:animate-pulse" />
                <div className="h-16 rounded-md border border-hairline bg-canvas motion-safe:animate-pulse" />
              </div>
              <div className="mt-4 h-[248px] rounded-md bg-canvas motion-safe:animate-pulse" />
            </div>
            <div className="overflow-hidden rounded-lg border border-hairline bg-surface lg:col-span-5">
              <div className="border-b border-hairline p-4 sm:p-5">
                <div className="h-5 w-44 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
                <div className="mt-1.5 h-3.5 w-36 rounded-sm bg-surface-elevated motion-safe:animate-pulse" />
              </div>
              <RowsSkeleton rows={5} edgeToEdge label={t.racket.loadingSpec} />
            </div>
          </div>
        ) : recommendation && spec ? (
          <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12 lg:items-stretch">
            {/* Card 2 (7 cols): Attribute Distribution Chart vs Tour Average */}
            <MotionCard
              as="section"
              ariaLabelledBy="cluster-telemetry-heading"
              delay={0.04}
              className="flex flex-col rounded-lg border border-hairline bg-surface p-4 sm:p-5 lg:col-span-7 lg:p-6"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline pb-4">
                <h2
                  id="cluster-telemetry-heading"
                  className="text-balance text-sm font-medium leading-snug tracking-tight text-ink sm:text-base"
                >
                  {recommendation.reference_player
                    ? `${recommendation.reference_player.short_name} ${t.racket.vsTourAvg}`
                    : `${translateCluster(recommendation.playstyle_cluster, lang)} ${t.racket.centroidVsTourAvg}`}
                </h2>
                <p className="font-mono text-[0.6875rem] tracking-tight tabular-nums text-ink-muted">
                  {t.racket.silhouetteWord} {recommendation.silhouette_score.toFixed(4)}
                </p>
              </div>

              {recommendation.metrics && (
                <dl className="grid grid-cols-1 divide-y divide-hairline border-b border-hairline font-mono text-xs tracking-tight tabular-nums sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                  <div className="py-3 sm:pr-4">
                    <dt className="text-[0.6875rem] uppercase leading-none tracking-wider text-ink-muted">
                      {t.racket.wUeRatio}
                    </dt>
                    <dd className="mt-1.5 text-sm font-semibold text-ink">
                      {recommendation.metrics.winner_error_ratio.toFixed(2)}
                    </dd>
                  </div>
                  <div className="py-3 sm:px-4">
                    <dt className="text-[0.6875rem] uppercase leading-none tracking-wider text-ink-muted">
                      {t.racket.lobAccuracy}
                    </dt>
                    <dd className="mt-1.5 text-sm font-semibold text-ink">
                      {recommendation.metrics.avg_lob_accuracy_pct.toFixed(1)}%
                    </dd>
                  </div>
                  <div className="py-3 sm:pl-4">
                    <dt className="text-[0.6875rem] uppercase leading-none tracking-wider text-ink-muted">
                      {t.racket.sampleWord}
                    </dt>
                    <dd className="mt-1.5 text-sm font-semibold text-ink">
                      {recommendation.metrics.matches_analyzed > 0
                        ? `${recommendation.metrics.matches_analyzed} ${t.common.matchesShort}`
                        : t.racket.centroidWord}
                    </dd>
                  </div>
                </dl>
              )}

              <div className="mt-4 flex items-center gap-4 text-[0.6875rem] text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-court" aria-hidden="true" />
                  {t.racket.selectedProfile}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-ink-muted" aria-hidden="true" />
                  {t.racket.tourAverage}
                </span>
              </div>

              <WidgetErrorBoundary minHeightClass="mt-3 min-h-[248px]">
                <div className="mt-3 min-h-[248px] w-full min-w-0 flex-1 touch-pan-y">
                  <ResponsiveContainer width="100%" height={248}>
                    <BarChart
                      data={telemetryChartData}
                      margin={{ top: 8, right: 16, left: -16, bottom: 4 }}
                      barGap={4}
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
                        padding={{ left: 12, right: 12 }}
                        stroke="var(--text-secondary)"
                        tick={<MultiLineXAxisTick />}
                        tickLine={false}
                        axisLine={{ stroke: "var(--border-hairline)" }}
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
                          `${Number(value).toFixed(2)} ${t.common.perMatchUnit}`,
                          name === "profile" ? t.racket.selectedProfile : t.racket.tourAverage,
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
              </WidgetErrorBoundary>
            </MotionCard>

            {/* Card 3 (5 cols): Similar Tour Pro Peers (5 per page) */}
            <MotionCard
              as="section"
              ariaLabelledBy="cluster-peers-heading"
              delay={0.08}
              className="flex flex-col overflow-hidden rounded-lg border border-hairline bg-surface lg:col-span-5"
            >
              <div className="border-b border-hairline p-4 sm:p-5">
                <h2
                  id="cluster-peers-heading"
                  className="text-balance text-sm font-medium leading-snug tracking-tight text-ink sm:text-base"
                >
                  {t.racket.clusterPeersTitle(
                    translateCluster(recommendation.playstyle_cluster, lang),
                  )}
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {t.racket.clusterPeersHint}
                </p>
              </div>

              {allPeers.length === 0 ? (
                <div className="p-4 sm:p-5">
                  <p className="max-w-prose text-sm leading-relaxed text-ink-muted">
                    {t.racket.noClusterPeers}
                  </p>
                  <button
                    type="button"
                    onClick={() => setRecTick((tick) => tick + 1)}
                    className="mt-3 min-h-[44px] rounded-md border border-control bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
                  >
                    {t.racket.retryRec}
                  </button>
                </div>
              ) : (
                <div className="flex flex-1 flex-col justify-between">
                  <div className="divide-y divide-hairline">
                    {paginatedPeers.map((peer) => {
                      const isActivePeer =
                        inputMode === "pro_idol" &&
                        recommendation.reference_player?.id === peer.id;
                      return (
                        <button
                          key={peer.id}
                          type="button"
                          disabled={recLoading}
                          onClick={() => handleSelectPeer(peer.id)}
                          aria-current={isActivePeer ? "true" : undefined}
                          className={`flex min-h-[56px] w-full items-center justify-between gap-3 border-l-2 px-4 py-3 text-left transition-colors duration-150 enabled:active:bg-surface-elevated disabled:cursor-not-allowed disabled:opacity-65 sm:px-5 ${
                            isActivePeer
                              ? "border-l-court bg-canvas/60 text-ink"
                              : "border-l-transparent enabled:hover:bg-surface-elevated/50"
                          }`}
                        >
                          <div className="flex min-w-0 items-baseline gap-2.5">
                            <span className="w-7 shrink-0 text-right font-mono text-xs tracking-tight tabular-nums text-ink-muted">
                              #{String(peer.rank_position).padStart(2, "0")}
                            </span>
                            <div className="min-w-0">
                              <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                                <span className="truncate">{peer.full_name}</span>
                                {isActivePeer && (
                                  <span className="shrink-0 rounded-md bg-canvas px-1.5 py-0.5 font-mono text-[0.6875rem] font-medium uppercase tracking-wider text-volt">
                                    {t.racket.activeProIndicator}
                                  </span>
                                )}
                              </p>
                              <p className="truncate font-mono text-[0.6875rem] uppercase tracking-wider text-ink-muted">
                                {peer.nationality} · {peer.preferred_side === "left" ? t.common.reves : t.common.drive} · {peer.racket_brand}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 flex-col items-end gap-0.5 font-mono tracking-tight tabular-nums">
                            <span className="rounded-md border border-hairline bg-canvas px-2 py-0.5 text-xs font-semibold text-court-bright">
                              {peer.cluster_confidence_pct.toFixed(0)}%
                            </span>
                            <span className="text-[0.6875rem] text-ink-muted">
                              W {peer.avg_winners.toFixed(1)} · S {peer.avg_smashes.toFixed(1)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <TelemetryPagination
                    page={safePeersPage}
                    totalPages={totalPeersPages}
                    onChangePage={setPeersPage}
                    ariaLabel={t.tactical.paginationAria}
                    prevLabel={t.tactical.prevPageAria}
                    nextLabel={t.tactical.nextPageAria}
                    pageIndicatorText={t.tactical.pageIndicator(safePeersPage, totalPeersPages)}
                  />
                </div>
              )}
            </MotionCard>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
