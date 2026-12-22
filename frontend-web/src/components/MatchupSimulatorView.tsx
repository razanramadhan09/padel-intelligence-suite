"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, ArrowLeftRight, Play } from "lucide-react";
import { motion } from "motion/react";
import { AppShell } from "@/components/AppShell";
import { useHealth } from "@/components/HealthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { MotionCard } from "@/components/MotionCard";
import { TelemetrySelect } from "@/components/TelemetrySelect";
import { ScoreboardSkeleton } from "@/components/TelemetrySkeleton";
import { TugOfWarStats, type TugOfWarRow } from "@/components/TugOfWarStats";
import { WordReveal } from "@/components/WordReveal";
import { fetchPlayers, postPredictMatchup } from "@/lib/api";
import {
  formatInteger,
  translateApiError,
  translateCourtType,
  translateDeltaSummary,
  translateFactorValue,
  translateFeatureLabel,
} from "@/lib/i18n";
import type {
  CourtType,
  MatchupPredictResponse,
  PlayerSummary,
} from "@/types/padel";

const MATCHUP_STORAGE_KEY = "padel-matchup-state-v1";

interface SavedMatchupState {
  teamALeft?: number | null;
  teamARight?: number | null;
  teamBLeft?: number | null;
  teamBRight?: number | null;
  courtType?: CourtType;
}

function findPlayerId(players: PlayerSummary[], needle: string): number | null {
  const lower = needle.toLowerCase();
  const match = players.find((p) => p.full_name.toLowerCase().includes(lower));
  return match ? match.id : null;
}

export function MatchupSimulatorView() {
  const { lang, t } = useLanguage();
  const { connectedEpoch } = useHealth();
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [playersLoading, setPlayersLoading] = useState(true);
  const [playersError, setPlayersError] = useState<string | null>(null);
  const [playersTick, setPlayersTick] = useState(0);

  const [teamALeft, setTeamALeft] = useState<number | null>(null);
  const [teamARight, setTeamARight] = useState<number | null>(null);
  const [teamBLeft, setTeamBLeft] = useState<number | null>(null);
  const [teamBRight, setTeamBRight] = useState<number | null>(null);
  const [courtType, setCourtType] = useState<CourtType>("outdoor");
  const [hydrated, setHydrated] = useState(false);

  const [prediction, setPrediction] = useState<MatchupPredictResponse | null>(null);
  const [predLoading, setPredLoading] = useState(true);
  const [predError, setPredError] = useState<string | null>(null);
  const [predIsValidationError, setPredIsValidationError] = useState(false);
  const [predTick, setPredTick] = useState(0);

  useEffect(() => {
    if (connectedEpoch === 0) return;
    if (playersError) setPlayersTick((n) => n + 1);
    if (predError && !predIsValidationError) setPredTick((n) => n + 1);
  }, [connectedEpoch]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(MATCHUP_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedMatchupState;
        if (typeof parsed.teamALeft === "number") setTeamALeft(parsed.teamALeft);
        if (typeof parsed.teamARight === "number") setTeamARight(parsed.teamARight);
        if (typeof parsed.teamBLeft === "number") setTeamBLeft(parsed.teamBLeft);
        if (typeof parsed.teamBRight === "number") setTeamBRight(parsed.teamBRight);
        if (parsed.courtType === "indoor" || parsed.courtType === "outdoor") {
          setCourtType(parsed.courtType);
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
      const payload: SavedMatchupState = {
        teamALeft,
        teamARight,
        teamBLeft,
        teamBRight,
        courtType,
      };
      window.sessionStorage.setItem(MATCHUP_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage write errors
    }
  }, [hydrated, teamALeft, teamARight, teamBLeft, teamBRight, courtType]);

  // 1. Load ranked players & seed default Final Rematch matchup
  useEffect(() => {
    const controller = new AbortController();
    setPlayersLoading(true);
    setPlayersError(null);
    fetchPlayers(controller.signal)
      .then((data) => {
        setPlayers(data.players);
        if (data.players.length >= 4) {
          const leftPool = data.players.filter((p) => p.preferred_side === "left");
          const rightPool = data.players.filter((p) => p.preferred_side === "right");

          const tapia = findPlayerId(data.players, "tapia") ?? leftPool[0]?.id ?? data.players[0].id;
          const coello = findPlayerId(data.players, "coello") ?? rightPool[0]?.id ?? data.players[1].id;
          const augs = findPlayerId(data.players, "augsburger") ?? leftPool[1]?.id ?? data.players[2].id;
          const lebron = findPlayerId(data.players, "lebron") ?? rightPool[1]?.id ?? data.players[3].id;

          const hasId = (id: number | null) =>
            id !== null && data.players.some((p) => p.id === id);

          setTeamALeft((prev) => (hasId(prev) ? prev : tapia));
          setTeamARight((prev) => (hasId(prev) ? prev : coello));
          setTeamBLeft((prev) => (hasId(prev) ? prev : augs));
          setTeamBRight((prev) => (hasId(prev) ? prev : lebron));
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

  const playersById = useMemo(
    () => new Map(players.map((p) => [p.id, p])),
    [players],
  );

  const leftSidePlayers = useMemo(
    () => players.filter((p) => p.preferred_side === "left"),
    [players],
  );
  const rightSidePlayers = useMemo(
    () => players.filter((p) => p.preferred_side === "right"),
    [players],
  );

  const duplicatePlayerIds = useMemo(() => {
    const counts = new Map<number, number>();
    for (const id of [teamALeft, teamARight, teamBLeft, teamBRight]) {
      if (id !== null) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }
    const duplicates = new Set<number>();
    for (const [id, count] of counts.entries()) {
      if (count > 1) duplicates.add(id);
    }
    return duplicates;
  }, [teamALeft, teamARight, teamBLeft, teamBRight]);

  // 2. Run XGBoost prediction whenever 4 distinct players or court_type changes
  useEffect(() => {
    if (
      teamALeft === null ||
      teamARight === null ||
      teamBLeft === null ||
      teamBRight === null
    ) {
      if (!playersLoading) {
        setPredLoading(false);
      }
      return;
    }

    const distinctCount = new Set([teamALeft, teamARight, teamBLeft, teamBRight]).size;
    if (distinctCount !== 4) {
      setPrediction(null);
      setPredLoading(false);
      setPredIsValidationError(true);
      setPredError(t.matchup.selectFourError);
      return;
    }

    const controller = new AbortController();
    setPredLoading(true);
    setPredIsValidationError(false);
    setPredError(null);

    postPredictMatchup(
      {
        team_a_left: teamALeft,
        team_a_right: teamARight,
        team_b_left: teamBLeft,
        team_b_right: teamBRight,
        court_type: courtType,
      },
      controller.signal,
    )
      .then((data) => {
        setPrediction(data);
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setPrediction(null);
        setPredError(err instanceof Error ? err.message : "Failed to predict matchup");
      })
      .finally(() => {
        if (!controller.signal.aborted) setPredLoading(false);
      });

    return () => controller.abort();
  }, [teamALeft, teamARight, teamBLeft, teamBRight, playersLoading, courtType, predTick, t.matchup.selectFourError]);

  const handleSwapTeams = () => {
    setTeamALeft(teamBLeft);
    setTeamARight(teamBRight);
    setTeamBLeft(teamALeft);
    setTeamBRight(teamARight);
  };

  const renderPlayerOptions = (
    primarySide: "left" | "right",
    excludeIds: (number | null)[],
  ) => {
    if (players.length === 0) {
      return <option value="">{t.common.loadingPlayers}</option>;
    }

    const primary = primarySide === "left" ? leftSidePlayers : rightSidePlayers;
    const secondary = primarySide === "left" ? rightSidePlayers : leftSidePlayers;
    const primaryLabel = primarySide === "left" ? t.matchup.leftSideLabel : t.matchup.rightSideLabel;
    const secondaryLabel = primarySide === "left" ? t.matchup.rightSideLabel : t.matchup.leftSideLabel;
    const excluded = new Set(excludeIds.filter((id): id is number => id !== null));

    return (
      <>
        <optgroup label={primaryLabel}>
          {primary.map((p) => (
            <option key={p.id} value={p.id} disabled={excluded.has(p.id)}>
              #{String(p.rank_position).padStart(2, "0")} {p.full_name} ({formatInteger(p.fip_points, lang)} {t.common.ptsUnit})
            </option>
          ))}
        </optgroup>
        <optgroup label={secondaryLabel}>
          {secondary.map((p) => (
            <option key={p.id} value={p.id} disabled={excluded.has(p.id)}>
              #{String(p.rank_position).padStart(2, "0")} {p.full_name} ({formatInteger(p.fip_points, lang)} {t.common.ptsUnit})
            </option>
          ))}
        </optgroup>
      </>
    );
  };

  const renderPlayerMetaBadge = (playerId: number | null) => {
    if (playerId === null) return null;
    const p = playersById.get(playerId);
    if (!p) return null;
    return (
      <p className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[0.6875rem] tracking-tight tabular-nums text-ink-muted">
        <span>
          #{String(p.rank_position).padStart(2, "0")} · {p.nationality}
        </span>
        <span className="text-ink">
          {formatInteger(p.fip_points, lang)} {t.common.ptsUnit}
        </span>
      </p>
    );
  };

  const teamAAvgFip = useMemo(() => {
    const a = teamALeft ? playersById.get(teamALeft) : undefined;
    const b = teamARight ? playersById.get(teamARight) : undefined;
    if (!a || !b) return null;
    return Math.round((a.fip_points + b.fip_points) / 2);
  }, [teamALeft, teamARight, playersById]);

  const teamBAvgFip = useMemo(() => {
    const a = teamBLeft ? playersById.get(teamBLeft) : undefined;
    const b = teamBRight ? playersById.get(teamBRight) : undefined;
    if (!a || !b) return null;
    return Math.round((a.fip_points + b.fip_points) / 2);
  }, [teamBLeft, teamBRight, playersById]);

  const tugRows: TugOfWarRow[] = useMemo(() => {
    if (!prediction) return [];
    const a = prediction.team_a;
    const b = prediction.team_b;
    const courtLabel = translateCourtType(prediction.court_type, lang);
    return [
      {
        key: "avg_fip_points",
        label: t.matchup.rowAvgFip,
        leftValue: a.avg_fip_points,
        rightValue: b.avg_fip_points,
        leftDisplay: formatInteger(a.avg_fip_points, lang),
        rightDisplay: formatInteger(b.avg_fip_points, lang),
        leader:
          a.avg_fip_points === b.avg_fip_points
            ? "tie"
            : a.avg_fip_points > b.avg_fip_points
              ? "A"
              : "B",
      },
      {
        key: "court_win_rate_pct",
        label: t.matchup.rowCourtWinRate(courtLabel),
        leftValue: a.court_win_rate_pct,
        rightValue: b.court_win_rate_pct,
        leftDisplay: `${a.court_win_rate_pct.toFixed(1)}%`,
        rightDisplay: `${b.court_win_rate_pct.toFixed(1)}%`,
        leader:
          a.court_win_rate_pct === b.court_win_rate_pct
            ? "tie"
            : a.court_win_rate_pct > b.court_win_rate_pct
              ? "A"
              : "B",
      },
      {
        key: "winner_error_ratio",
        label: t.matchup.rowWinnerUe,
        leftValue: a.winner_error_ratio,
        rightValue: b.winner_error_ratio,
        leftDisplay: a.winner_error_ratio.toFixed(2),
        rightDisplay: b.winner_error_ratio.toFixed(2),
        leader:
          a.winner_error_ratio === b.winner_error_ratio
            ? "tie"
            : a.winner_error_ratio > b.winner_error_ratio
              ? "A"
              : "B",
      },
      {
        key: "duo_synergy_score",
        label: t.matchup.rowDuoSynergy,
        leftValue: a.duo_synergy_score,
        rightValue: b.duo_synergy_score,
        leftDisplay: a.duo_synergy_score.toFixed(1),
        rightDisplay: b.duo_synergy_score.toFixed(1),
        leader:
          a.duo_synergy_score === b.duo_synergy_score
            ? "tie"
            : a.duo_synergy_score > b.duo_synergy_score
              ? "A"
              : "B",
      },
      {
        key: "net_win_pct",
        label: t.matchup.rowNetDominance,
        leftValue: a.net_win_pct,
        rightValue: b.net_win_pct,
        leftDisplay: `${a.net_win_pct.toFixed(1)}%`,
        rightDisplay: `${b.net_win_pct.toFixed(1)}%`,
        leader:
          a.net_win_pct === b.net_win_pct
            ? "tie"
            : a.net_win_pct > b.net_win_pct
              ? "A"
              : "B",
      },
      {
        key: "avg_smashes",
        label: t.matchup.rowSmashesPerMatch,
        leftValue: a.avg_smashes,
        rightValue: b.avg_smashes,
        leftDisplay: a.avg_smashes.toFixed(1),
        rightDisplay: b.avg_smashes.toFixed(1),
        leader:
          a.avg_smashes === b.avg_smashes
            ? "tie"
            : a.avg_smashes > b.avg_smashes
              ? "A"
              : "B",
      },
    ];
  }, [prediction, lang, t]);

  return (
    <AppShell activeModule="matchup-simulator">
      {/* Command Header */}
      <header className="border-b border-hairline bg-canvas">
        <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8">
          <WordReveal
            as="h1"
            text={t.matchup.title}
            className="text-balance font-display text-2xl font-bold uppercase leading-tight tracking-wide text-ink sm:text-3xl"
          />
          <p className="mt-1 max-w-prose text-xs text-ink-muted sm:text-sm">
            {t.matchup.topFactorsMeta}
          </p>
        </div>
      </header>

      {/* Workspace */}
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        {/* Symmetric Face-Off Arena (5 : 2 : 5) */}
        <section aria-label={t.matchup.sectionAria}>
          {playersError ? (
            <div
              role="alert"
              className="rounded-lg border border-error/60 bg-surface p-4 sm:p-5"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                <p className="text-sm text-error">
                  {t.matchup.rosterErrorPrefix}: {translateApiError(playersError, lang)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPlayersTick((tick) => tick + 1)}
                className="mt-3 min-h-[44px] rounded-md border border-control bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
              >
                {t.matchup.retryRoster}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
              {/* Team A Card (5 cols) */}
              <MotionCard
                as="div"
                immediate
                className="rounded-lg border border-hairline bg-surface p-4 sm:p-5 lg:col-span-5"
              >
                <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3">
                  <WordReveal
                    as="h2"
                    text={t.matchup.teamALabel}
                    className="text-sm font-medium tracking-tight text-court-bright sm:text-base"
                  />
                  {teamAAvgFip !== null && (
                    <span className="rounded-md border border-hairline bg-canvas px-2 py-0.5 font-mono text-[0.6875rem] tracking-tight tabular-nums text-ink-muted">
                      {t.matchup.avgFip}{" "}
                      <strong className="font-semibold text-ink">
                        {formatInteger(teamAAvgFip, lang)}
                      </strong>
                    </span>
                  )}
                </div>

                <div className="mt-4 space-y-4">
                  <div className="min-w-0">
                    <label
                      htmlFor="team-a-left-select"
                      className="block text-[0.6875rem] font-medium uppercase tracking-wider text-ink-muted"
                    >
                      {t.matchup.leftSideLabel}
                    </label>
                    <div className="mt-1">
                      <TelemetrySelect
                        id="team-a-left-select"
                        value={teamALeft ?? ""}
                        onChange={(e) => setTeamALeft(Number(e.target.value))}
                        disabled={playersLoading || players.length === 0}
                        aria-invalid={
                          teamALeft !== null && duplicatePlayerIds.has(teamALeft)
                            ? true
                            : undefined
                        }
                        aria-describedby={
                          predIsValidationError &&
                          teamALeft !== null &&
                          duplicatePlayerIds.has(teamALeft)
                            ? "matchup-validation-error"
                            : undefined
                        }
                      >
                        {renderPlayerOptions("left", [teamARight, teamBLeft, teamBRight])}
                      </TelemetrySelect>
                    </div>
                    {renderPlayerMetaBadge(teamALeft)}
                  </div>

                  <div className="min-w-0">
                    <label
                      htmlFor="team-a-right-select"
                      className="block text-[0.6875rem] font-medium uppercase tracking-wider text-ink-muted"
                    >
                      {t.matchup.rightSideLabel}
                    </label>
                    <div className="mt-1">
                      <TelemetrySelect
                        id="team-a-right-select"
                        value={teamARight ?? ""}
                        onChange={(e) => setTeamARight(Number(e.target.value))}
                        disabled={playersLoading || players.length === 0}
                        aria-invalid={
                          teamARight !== null && duplicatePlayerIds.has(teamARight)
                            ? true
                            : undefined
                        }
                        aria-describedby={
                          predIsValidationError &&
                          teamARight !== null &&
                          duplicatePlayerIds.has(teamARight)
                            ? "matchup-validation-error"
                            : undefined
                        }
                      >
                        {renderPlayerOptions("right", [teamALeft, teamBLeft, teamBRight])}
                      </TelemetrySelect>
                    </div>
                    {renderPlayerMetaBadge(teamARight)}
                  </div>
                </div>
              </MotionCard>

              {/* Center Controls Card (2 cols) */}
              <MotionCard
                as="div"
                immediate
                className="order-last flex flex-col justify-between gap-3 rounded-lg border border-hairline bg-surface p-4 md:col-span-2 md:flex-row md:items-end lg:order-none lg:col-span-2 lg:flex-col lg:items-stretch"
              >
                <div className="min-w-0 flex-1 lg:flex-none">
                  <span
                    id="matchup-court-label"
                    className="mb-1.5 block text-[0.6875rem] font-medium uppercase leading-none tracking-wider text-ink-muted lg:text-center"
                  >
                    {t.common.courtCondition}
                  </span>
                  <div
                    role="group"
                    aria-labelledby="matchup-court-label"
                    className="grid h-11 grid-cols-2 items-center gap-1 lg:h-auto lg:grid-cols-1"
                  >
                    {(["outdoor", "indoor"] as CourtType[]).map((ct) => {
                      const active = courtType === ct;
                      return (
                        <button
                          key={ct}
                          type="button"
                          onClick={() => setCourtType(ct)}
                          aria-pressed={active}
                          className={`relative inline-flex h-11 items-center justify-center whitespace-nowrap rounded-full px-3 text-xs transition-colors duration-150 ${
                            active
                              ? "font-semibold text-canvas"
                              : "font-medium text-ink-muted hover:text-ink"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="matchup-court-pill"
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
                          <span className="relative z-10">
                            {translateCourtType(ct, lang)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
                  <button
                    type="button"
                    onClick={handleSwapTeams}
                    aria-label={t.matchup.swapTeamsAria}
                    aria-busy={predLoading}
                    disabled={playersLoading || predLoading}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-control bg-canvas px-3 text-xs font-medium text-ink transition-colors duration-150 enabled:hover:border-ink enabled:hover:bg-surface-elevated enabled:active:bg-hairline disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ArrowLeftRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t.matchup.swapTeams}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPredTick((tick) => tick + 1)}
                    aria-busy={predLoading}
                    disabled={playersLoading || predLoading}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md bg-court px-3 text-xs font-semibold text-canvas transition-colors duration-150 enabled:hover:bg-court-bright enabled:active:bg-court-bright disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t.matchup.simulateBtn}</span>
                  </button>
                </div>
              </MotionCard>

              {/* Team B Card (5 cols) */}
              <MotionCard
                as="div"
                immediate
                className="rounded-lg border border-hairline bg-surface p-4 sm:p-5 lg:col-span-5"
              >
                <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3">
                  <WordReveal
                    as="h2"
                    text={t.matchup.teamBLabel}
                    className="text-sm font-medium tracking-tight text-ink sm:text-base"
                  />
                  {teamBAvgFip !== null && (
                    <span className="rounded-md border border-hairline bg-canvas px-2 py-0.5 font-mono text-[0.6875rem] tracking-tight tabular-nums text-ink-muted">
                      {t.matchup.avgFip}{" "}
                      <strong className="font-semibold text-ink">
                        {formatInteger(teamBAvgFip, lang)}
                      </strong>
                    </span>
                  )}
                </div>

                <div className="mt-4 space-y-4">
                  <div className="min-w-0">
                    <label
                      htmlFor="team-b-left-select"
                      className="block text-[0.6875rem] font-medium uppercase tracking-wider text-ink-muted"
                    >
                      {t.matchup.leftSideLabel}
                    </label>
                    <div className="mt-1">
                      <TelemetrySelect
                        id="team-b-left-select"
                        value={teamBLeft ?? ""}
                        onChange={(e) => setTeamBLeft(Number(e.target.value))}
                        disabled={playersLoading || players.length === 0}
                        aria-invalid={
                          teamBLeft !== null && duplicatePlayerIds.has(teamBLeft)
                            ? true
                            : undefined
                        }
                        aria-describedby={
                          predIsValidationError &&
                          teamBLeft !== null &&
                          duplicatePlayerIds.has(teamBLeft)
                            ? "matchup-validation-error"
                            : undefined
                        }
                      >
                        {renderPlayerOptions("left", [teamALeft, teamARight, teamBRight])}
                      </TelemetrySelect>
                    </div>
                    {renderPlayerMetaBadge(teamBLeft)}
                  </div>

                  <div className="min-w-0">
                    <label
                      htmlFor="team-b-right-select"
                      className="block text-[0.6875rem] font-medium uppercase tracking-wider text-ink-muted"
                    >
                      {t.matchup.rightSideLabel}
                    </label>
                    <div className="mt-1">
                      <TelemetrySelect
                        id="team-b-right-select"
                        value={teamBRight ?? ""}
                        onChange={(e) => setTeamBRight(Number(e.target.value))}
                        disabled={playersLoading || players.length === 0}
                        aria-invalid={
                          teamBRight !== null && duplicatePlayerIds.has(teamBRight)
                            ? true
                            : undefined
                        }
                        aria-describedby={
                          predIsValidationError &&
                          teamBRight !== null &&
                          duplicatePlayerIds.has(teamBRight)
                            ? "matchup-validation-error"
                            : undefined
                        }
                      >
                        {renderPlayerOptions("right", [teamALeft, teamARight, teamBLeft])}
                      </TelemetrySelect>
                    </div>
                    {renderPlayerMetaBadge(teamBRight)}
                  </div>
                </div>
              </MotionCard>
            </div>
          )}
        </section>

        {/* Broadcast Win Probability Result Card */}
        <MotionCard
          as="section"
          delay={0.06}
          className="rounded-lg border border-hairline bg-surface p-4 sm:p-5 lg:p-6"
        >
          {predLoading ? (
            <ScoreboardSkeleton label={t.matchup.loadingPred} />
          ) : predError ? (
            <div
              id={predIsValidationError ? "matchup-validation-error" : undefined}
              role="alert"
              className="border-l-2 border-error py-1 pl-3.5"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                <p className="text-sm text-error">
                  {predIsValidationError
                    ? predError
                    : `${t.matchup.predErrorPrefix}: ${translateApiError(predError, lang)}`}
                </p>
              </div>
              {!predIsValidationError && (
                <button
                  type="button"
                  onClick={() => setPredTick((tick) => tick + 1)}
                  className="mt-3 min-h-[44px] rounded-md border border-control bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
                >
                  {t.matchup.retryPred}
                </button>
              )}
            </div>
          ) : !prediction ? (
            <p className="max-w-prose text-sm leading-relaxed text-ink-muted">{t.matchup.emptyPred}</p>
          ) : (
            <div aria-live="polite">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-4">
                <p className="font-mono text-xs tracking-tight tabular-nums text-ink-muted">
                  {t.matchup.marginPrefix} +{prediction.confidence_margin_pct.toFixed(1)} {t.common.ptsUnit} ·{" "}
                  {prediction.historical_h2h_matches > 0
                    ? t.matchup.dbH2h(
                        prediction.historical_team_a_wins,
                        prediction.historical_team_b_wins,
                        prediction.historical_h2h_matches,
                      )
                    : t.matchup.firstMeeting}
                </p>
                <span className="rounded-md border border-hairline bg-canvas px-2.5 py-1 font-mono text-[0.6875rem] tracking-tight tabular-nums text-ink-muted">
                  ROC-AUC{" "}
                  <strong className="font-semibold text-ink">
                    {prediction.model_roc_auc.toFixed(3)}
                  </strong>{" "}
                  · {prediction.model_accuracy_pct.toFixed(1)}%
                </span>
              </div>

              {/* Dual-Side Large Probability Readout */}
              <div className="mt-5 grid grid-cols-1 items-center gap-5 md:grid-cols-[1fr_auto_1fr]">
                {/* Team A */}
                <div className="min-w-0 text-center md:text-left">
                  <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
                    <span className="text-[0.6875rem] font-medium uppercase tracking-wider text-court-bright">
                      {t.matchup.teamAShort}
                    </span>
                    {prediction.predicted_winner === "A" && (
                      <span className="rounded-md bg-canvas px-2 py-0.5 font-mono text-[0.6875rem] font-semibold uppercase tracking-wider text-volt">
                        {t.matchup.predictedWinner}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 truncate text-base font-semibold tracking-tight text-ink sm:text-lg">
                    {prediction.team_a.label}
                  </p>
                  <p
                    className={`mt-1.5 font-display text-4xl font-bold leading-none tracking-tight tabular-nums sm:text-5xl ${
                      prediction.predicted_winner === "A" ? "text-volt" : "text-ink"
                    }`}
                  >
                    {prediction.team_a.win_probability_pct.toFixed(1)}%
                  </p>
                </div>

                <div className="hidden font-mono text-xs uppercase tracking-wider text-ink-muted md:block">
                  VS
                </div>

                {/* Team B */}
                <div className="min-w-0 text-center md:text-right">
                  <div className="flex flex-wrap items-center justify-center gap-2 md:justify-end">
                    <span className="text-[0.6875rem] font-medium uppercase tracking-wider text-ink-muted">
                      {t.matchup.teamBShort}
                    </span>
                    {prediction.predicted_winner === "B" && (
                      <span className="rounded-md bg-canvas px-2 py-0.5 font-mono text-[0.6875rem] font-semibold uppercase tracking-wider text-volt">
                        {t.matchup.predictedWinner}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 truncate text-base font-semibold tracking-tight text-ink sm:text-lg">
                    {prediction.team_b.label}
                  </p>
                  <p
                    className={`mt-1.5 font-display text-4xl font-bold leading-none tracking-tight tabular-nums sm:text-5xl ${
                      prediction.predicted_winner === "B" ? "text-volt" : "text-ink"
                    }`}
                  >
                    {prediction.team_b.win_probability_pct.toFixed(1)}%
                  </p>
                </div>
              </div>

              {/* Full-Width Probability Bar */}
              <div
                role="img"
                data-bar-track
                aria-label={`${prediction.team_a.label} ${prediction.team_a.win_probability_pct.toFixed(1)}% vs ${prediction.team_b.label} ${prediction.team_b.win_probability_pct.toFixed(1)}%`}
                className="mt-5 flex h-3 w-full gap-0.5 overflow-hidden rounded-md bg-canvas"
              >
                <div
                  data-bar-fill
                  className="bg-court"
                  style={{ width: `${prediction.team_a.win_probability_pct}%` }}
                />
                <div
                  data-bar-fill
                  className="bg-control"
                  style={{ width: `${prediction.team_b.win_probability_pct}%` }}
                />
              </div>
            </div>
          )}
        </MotionCard>

        {/* Middle Asymmetric 8/4 Cards + Bottom Tug-of-War Card */}
        {prediction && !predLoading && !predError && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
              {/* Left (8 cols): Top 3 Deciding Factors */}
              <MotionCard
                as="section"
                ariaLabelledBy="top-factors-heading"
                delay={0.04}
                className="min-w-0 overflow-hidden rounded-lg border border-hairline bg-surface lg:col-span-8"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline p-4 sm:p-5">
                  <WordReveal
                    as="h2"
                    id="top-factors-heading"
                    text={t.matchup.topFactorsTitle}
                    className="text-balance text-sm font-medium leading-snug tracking-tight text-ink sm:text-base"
                  />
                  <p className="font-mono text-xs tracking-tight tabular-nums text-ink-muted">
                    {t.matchup.topFactorsMeta}
                  </p>
                </div>

                <div className="divide-y divide-hairline">
                  {prediction.top_factors.map((factor, idx) => {
                    const factorLabel = translateFeatureLabel(
                      factor.feature_key,
                      factor.label,
                      lang,
                    );
                    return (
                      <div key={factor.feature_key} className="space-y-2.5 p-4 sm:px-5">
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="min-w-0 truncate text-sm font-semibold text-ink">
                            <span className="mr-2 font-mono text-xs tracking-tight tabular-nums text-court-bright">
                              0{idx + 1}
                            </span>
                            {factorLabel}
                          </p>
                          <span className="shrink-0 font-mono text-xs font-semibold tracking-tight tabular-nums text-court-bright">
                            {factor.importance_pct.toFixed(1)}% {t.matchup.weightSuffix}
                          </span>
                        </div>

                        <div
                          role="img"
                          data-bar-track
                          aria-label={`${factorLabel}: ${factor.importance_pct.toFixed(1)}%`}
                          className="h-1.5 w-full overflow-hidden rounded-sm bg-canvas"
                        >
                          <div
                            data-bar-fill
                            className={`h-full rounded-sm ${
                              idx === 0 ? "bg-court" : "bg-court/80"
                            }`}
                            style={{
                              width: `${Math.max(4, Math.min(100, factor.importance_pct))}%`,
                            }}
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-xs tracking-tight tabular-nums xl:flex-nowrap">
                          <span
                            className={
                              factor.favored_team === "A"
                                ? "font-semibold text-volt"
                                : "text-ink"
                            }
                          >
                            A: {translateFactorValue(factor.team_a_value, lang)}
                          </span>
                          <span className="order-last w-full font-sans text-xs leading-normal text-ink-muted xl:order-none xl:w-auto xl:truncate">
                            {translateDeltaSummary(factor.delta_summary, lang)}
                          </span>
                          <span
                            className={
                              factor.favored_team === "B"
                                ? "font-semibold text-volt"
                                : "text-ink"
                            }
                          >
                            B: {translateFactorValue(factor.team_b_value, lang)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </MotionCard>

              {/* Right (4 cols): Duo Chemistry & Model Validation Ledger */}
              <MotionCard
                as="section"
                ariaLabelledBy="chemistry-context-heading"
                delay={0.08}
                className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-hairline bg-surface lg:col-span-4"
              >
                <div className="border-b border-hairline p-4 sm:p-5">
                  <WordReveal
                    as="h2"
                    id="chemistry-context-heading"
                    text={t.matchup.chemistryTitle}
                    className="text-balance text-sm font-medium leading-snug tracking-tight text-ink sm:text-base"
                  />
                </div>

                <dl className="flex-1 divide-y divide-hairline font-mono text-xs tracking-tight tabular-nums">
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <dt className="min-w-0 font-sans text-ink-muted">{t.matchup.teamAShared}</dt>
                    <dd className="min-w-0 break-words text-right font-semibold text-court-bright">
                      {prediction.team_a.duo_matches_together}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <dt className="min-w-0 font-sans text-ink-muted">{t.matchup.teamBShared}</dt>
                    <dd className="min-w-0 break-words text-right font-semibold text-ink">
                      {prediction.team_b.duo_matches_together}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <dt className="min-w-0 font-sans text-ink-muted">{t.matchup.historicalH2h}</dt>
                    <dd className="min-w-0 break-words text-right font-semibold text-ink">
                      {prediction.historical_h2h_matches > 0
                        ? `${prediction.historical_team_a_wins}-${prediction.historical_team_b_wins} (${prediction.historical_h2h_matches} ${t.common.matchesShort})`
                        : t.matchup.firstMeeting}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <dt className="min-w-0 font-sans text-ink-muted">{t.matchup.validationAccuracy}</dt>
                    <dd className="min-w-0 break-words text-right font-semibold text-ink">
                      {prediction.model_accuracy_pct.toFixed(1)}%
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <dt className="min-w-0 font-sans text-ink-muted">{t.matchup.rocAucSample}</dt>
                    <dd className="min-w-0 break-words text-right font-semibold text-ink">
                      {prediction.model_roc_auc.toFixed(4)} · {prediction.matches_trained} {t.common.matchesShort}
                    </dd>
                  </div>
                </dl>
              </MotionCard>
            </div>

            {/* Bottom Card: Pair Stats Comparison */}
            <MotionCard
              as="section"
              ariaLabelledBy="duo-tug-heading"
              delay={0.1}
              className="rounded-lg border border-hairline bg-surface p-4 sm:p-5 lg:p-6"
            >
              <div className="border-b border-hairline pb-4">
                <WordReveal
                  as="h2"
                  id="duo-tug-heading"
                  text={t.matchup.pairMatchupStatsTitle}
                  className="text-balance text-sm font-medium leading-snug tracking-tight text-ink sm:text-base"
                />
              </div>

              <div className="pt-4">
                <TugOfWarStats
                  leftTeamLabel={prediction.team_a.label}
                  rightTeamLabel={prediction.team_b.label}
                  rows={tugRows}
                />
              </div>
            </MotionCard>
          </>
        )}
      </div>
    </AppShell>
  );
}
