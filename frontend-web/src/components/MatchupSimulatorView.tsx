"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { TelemetrySelect } from "@/components/TelemetrySelect";
import { ScoreboardSkeleton } from "@/components/TelemetrySkeleton";
import { TugOfWarStats, type TugOfWarRow } from "@/components/TugOfWarStats";
import { fetchPlayers, postPredictMatchup } from "@/lib/api";
import type {
  CourtType,
  MatchupPredictResponse,
  PlayerSummary,
} from "@/types/padel";

function findPlayerId(players: PlayerSummary[], needle: string): number | null {
  const lower = needle.toLowerCase();
  const match = players.find((p) => p.full_name.toLowerCase().includes(lower));
  return match ? match.id : null;
}

function getPairMonogram(leftShort: string, rightShort: string): string {
  const token = (s: string) => {
    const parts = s.replace(/\./g, "").trim().split(/\s+/);
    const last = parts[parts.length - 1] ?? s;
    return last.slice(0, 2).toUpperCase();
  };
  return `${token(leftShort)}/${token(rightShort)}`;
}

export function MatchupSimulatorView() {
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [playersLoading, setPlayersLoading] = useState(true);
  const [playersError, setPlayersError] = useState<string | null>(null);
  const [playersTick, setPlayersTick] = useState(0);

  const [teamALeft, setTeamALeft] = useState<number | null>(null);
  const [teamARight, setTeamARight] = useState<number | null>(null);
  const [teamBLeft, setTeamBLeft] = useState<number | null>(null);
  const [teamBRight, setTeamBRight] = useState<number | null>(null);
  const [courtType, setCourtType] = useState<CourtType>("outdoor");

  const [prediction, setPrediction] = useState<MatchupPredictResponse | null>(null);
  const [predLoading, setPredLoading] = useState(true);
  const [predError, setPredError] = useState<string | null>(null);
  const [predTick, setPredTick] = useState(0);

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

          setTeamALeft((prev) => prev ?? tapia);
          setTeamARight((prev) => prev ?? coello);
          setTeamBLeft((prev) => prev ?? augs);
          setTeamBRight((prev) => prev ?? lebron);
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

  const leftSidePlayers = useMemo(
    () => players.filter((p) => p.preferred_side === "left"),
    [players],
  );
  const rightSidePlayers = useMemo(
    () => players.filter((p) => p.preferred_side === "right"),
    [players],
  );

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
      setPredError("Select four distinct players across Team A and Team B.");
      return;
    }

    const controller = new AbortController();
    setPredLoading(true);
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
  }, [teamALeft, teamARight, teamBLeft, teamBRight, playersLoading, courtType, predTick]);

  const presets = useMemo(() => {
    const tapia = findPlayerId(players, "tapia");
    const coello = findPlayerId(players, "coello");
    const augs = findPlayerId(players, "augsburger");
    const lebron = findPlayerId(players, "lebron");
    const galan = findPlayerId(players, "galan");
    const chingotto = findPlayerId(players, "chingotto");

    const list: {
      id: string;
      label: string;
      aLeft: number;
      aRight: number;
      bLeft: number;
      bRight: number;
      court: CourtType;
    }[] = [];

    if (tapia && coello && augs && lebron) {
      list.push({
        id: "final-rematch",
        label: "Tapia/Coello vs Augsburger/Lebron",
        aLeft: tapia,
        aRight: coello,
        bLeft: augs,
        bRight: lebron,
        court: "outdoor",
      });
    }
    if (tapia && coello && galan && chingotto) {
      list.push({
        id: "superclasico",
        label: "Tapia/Coello vs Galan/Chingotto",
        aLeft: tapia,
        aRight: coello,
        bLeft: galan,
        bRight: chingotto,
        court: "indoor",
      });
    }
    return list;
  }, [players]);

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
      return <option value="">Loading players...</option>;
    }

    const primary = primarySide === "left" ? leftSidePlayers : rightSidePlayers;
    const secondary = primarySide === "left" ? rightSidePlayers : leftSidePlayers;
    const primaryLabel = primarySide === "left" ? "Left Side (Reves)" : "Right Side (Drive)";
    const secondaryLabel = primarySide === "left" ? "Right Side (Drive)" : "Left Side (Reves)";
    const excluded = new Set(excludeIds.filter((id): id is number => id !== null));

    return (
      <>
        <optgroup label={primaryLabel}>
          {primary.map((p) => (
            <option key={p.id} value={p.id} disabled={excluded.has(p.id)}>
              #{String(p.rank_position).padStart(2, "0")} {p.full_name} ({p.fip_points.toLocaleString("en-US")} pts)
            </option>
          ))}
        </optgroup>
        <optgroup label={secondaryLabel}>
          {secondary.map((p) => (
            <option key={p.id} value={p.id} disabled={excluded.has(p.id)}>
              #{String(p.rank_position).padStart(2, "0")} {p.full_name} ({p.fip_points.toLocaleString("en-US")} pts)
            </option>
          ))}
        </optgroup>
      </>
    );
  };

  const tugRows: TugOfWarRow[] = useMemo(() => {
    if (!prediction) return [];
    const a = prediction.team_a;
    const b = prediction.team_b;
    return [
      {
        key: "avg_fip_points",
        label: "Average FIP Points",
        leftValue: a.avg_fip_points,
        rightValue: b.avg_fip_points,
        leftDisplay: a.avg_fip_points.toLocaleString("en-US"),
        rightDisplay: b.avg_fip_points.toLocaleString("en-US"),
        leader:
          a.avg_fip_points === b.avg_fip_points
            ? "tie"
            : a.avg_fip_points > b.avg_fip_points
              ? "A"
              : "B",
      },
      {
        key: "court_win_rate_pct",
        label: `${prediction.court_type === "indoor" ? "Indoor" : "Outdoor"} Win Rate`,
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
        label: "Winner / UE Ratio",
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
        label: "Duo Synergy Index",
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
        label: "Net Dominance",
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
        label: "Smashes / Match",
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
  }, [prediction]);

  return (
    <AppShell activeModule="matchup-simulator">
      {/* Page Header & Quick Matchup Presets */}
      <header className="border-b border-hairline bg-canvas px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Module 03 / XGBoost Duo Synergy
            </p>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
              Matchup Simulator
            </h1>
          </div>

          {presets.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setTeamALeft(preset.aLeft);
                    setTeamARight(preset.aRight);
                    setTeamBLeft(preset.bLeft);
                    setTeamBRight(preset.bRight);
                    setCourtType(preset.court);
                  }}
                  className="min-h-[44px] rounded-md border border-control bg-surface px-3 text-xs font-medium text-ink transition-colors duration-150 hover:border-court hover:bg-surface-elevated active:bg-hairline"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Precision Telemetry Bento Grid */}
      <div className="mx-auto max-w-[1440px] space-y-6 p-4 sm:p-6">
        {/* Top Panel: Duo Builder + Broadcast Prediction Scoreboard */}
        <section
          aria-label="Matchup builder and win probability scoreboard"
          className="rounded-lg border border-hairline bg-surface"
        >
          {/* Duo Builder Row */}
          <div className="border-b border-hairline p-4 sm:p-5">
            {playersError ? (
              <div role="alert" className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-error">
                  Failed to load player roster: {playersError}
                </p>
                <button
                  type="button"
                  onClick={() => setPlayersTick((t) => t + 1)}
                  className="min-h-[44px] rounded-md border border-control bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
                >
                  Retry Roster
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_auto_1fr] xl:items-end">
                {/* Team A Selector */}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-court-bright">
                    Team A · Court Blue
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="min-w-0">
                      <label
                        htmlFor="team-a-left-select"
                        className="block text-[11px] font-medium uppercase tracking-wider text-ink-muted"
                      >
                        Left Side (Reves)
                      </label>
                      <div className="mt-1">
                        <TelemetrySelect
                          id="team-a-left-select"
                          value={teamALeft ?? ""}
                          onChange={(e) => setTeamALeft(Number(e.target.value))}
                          disabled={playersLoading || players.length === 0}
                        >
                          {renderPlayerOptions("left", [teamARight, teamBLeft, teamBRight])}
                        </TelemetrySelect>
                      </div>
                    </div>
                    <div className="min-w-0">
                      <label
                        htmlFor="team-a-right-select"
                        className="block text-[11px] font-medium uppercase tracking-wider text-ink-muted"
                      >
                        Right Side (Drive)
                      </label>
                      <div className="mt-1">
                        <TelemetrySelect
                          id="team-a-right-select"
                          value={teamARight ?? ""}
                          onChange={(e) => setTeamARight(Number(e.target.value))}
                          disabled={playersLoading || players.length === 0}
                        >
                          {renderPlayerOptions("right", [teamALeft, teamBLeft, teamBRight])}
                        </TelemetrySelect>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Center Controls: Court Condition + Swap */}
                <div className="flex flex-col items-stretch justify-end gap-2.5 border-y border-hairline py-4 xl:items-center xl:border-x xl:border-y-0 xl:px-5 xl:py-0">
                  <fieldset>
                    <legend className="text-[11px] font-medium uppercase tracking-wider text-ink-muted xl:text-center">
                      Court Condition
                    </legend>
                    <div className="mt-1 inline-flex w-full rounded-md border border-control bg-canvas p-0.5 xl:w-auto">
                      {(["outdoor", "indoor"] as CourtType[]).map((ct) => {
                        const active = courtType === ct;
                        return (
                          <button
                            key={ct}
                            type="button"
                            onClick={() => setCourtType(ct)}
                            aria-pressed={active}
                            className={`min-h-[44px] flex-1 rounded-xs px-3.5 text-xs font-medium transition-colors duration-150 sm:min-h-[40px] xl:flex-none ${
                              active
                                ? "bg-court font-semibold text-canvas hover:bg-court-bright active:bg-court-bright"
                                : "text-ink-muted hover:text-ink active:bg-surface-elevated"
                            }`}
                          >
                            {ct === "indoor" ? "Indoor" : "Outdoor"}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>

                  <button
                    type="button"
                    onClick={handleSwapTeams}
                    aria-label="Swap Team A and Team B"
                    disabled={playersLoading}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-control bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 enabled:hover:border-ink enabled:hover:bg-surface-elevated enabled:active:bg-hairline disabled:opacity-60"
                  >
                    <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                    <span>Swap Teams</span>
                  </button>
                </div>

                {/* Team B Selector */}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink-muted">
                    Team B · Zinc Reference
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="min-w-0">
                      <label
                        htmlFor="team-b-left-select"
                        className="block text-[11px] font-medium uppercase tracking-wider text-ink-muted"
                      >
                        Left Side (Reves)
                      </label>
                      <div className="mt-1">
                        <TelemetrySelect
                          id="team-b-left-select"
                          value={teamBLeft ?? ""}
                          onChange={(e) => setTeamBLeft(Number(e.target.value))}
                          disabled={playersLoading || players.length === 0}
                        >
                          {renderPlayerOptions("left", [teamALeft, teamARight, teamBRight])}
                        </TelemetrySelect>
                      </div>
                    </div>
                    <div className="min-w-0">
                      <label
                        htmlFor="team-b-right-select"
                        className="block text-[11px] font-medium uppercase tracking-wider text-ink-muted"
                      >
                        Right Side (Drive)
                      </label>
                      <div className="mt-1">
                        <TelemetrySelect
                          id="team-b-right-select"
                          value={teamBRight ?? ""}
                          onChange={(e) => setTeamBRight(Number(e.target.value))}
                          disabled={playersLoading || players.length === 0}
                        >
                          {renderPlayerOptions("right", [teamALeft, teamARight, teamBLeft])}
                        </TelemetrySelect>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Broadcast Prediction Scoreboard Body */}
          <div className="rounded-b-lg bg-canvas px-4 py-5 sm:px-6 sm:py-6">
            {predLoading ? (
              <ScoreboardSkeleton label="Running XGBoost matchup inference across FIP differential, W/UE ratio, and duo synergy" />
            ) : predError ? (
              <div role="alert" className="border-l-2 border-error pl-3.5">
                <p className="text-sm text-error">
                  Prediction unavailable: {predError}
                </p>
                <button
                  type="button"
                  onClick={() => setPredTick((t) => t + 1)}
                  className="mt-3 min-h-[44px] rounded-md border border-control bg-surface px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
                >
                  Retry Prediction
                </button>
              </div>
            ) : !prediction ? (
              <p className="text-sm text-ink-muted">
                Select four distinct players above to compute win probability.
              </p>
            ) : (
              <div aria-live="polite">
                <h2 className="sr-only">Matchup Win Probability Scoreboard</h2>

                {/* 3-Column Broadcast Prediction Display */}
                <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-[1fr_auto_1fr]">
                  {/* Team A */}
                  <div className="flex items-center gap-3.5 md:justify-end md:text-right">
                    <div className="order-2 min-w-0 md:order-1">
                      <div className="flex flex-wrap items-center gap-2 md:justify-end">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-court-bright">
                          Team A
                        </p>
                        {prediction.predicted_winner === "A" && (
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-volt">
                            Predicted Winner
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-base font-semibold tracking-tight text-ink sm:text-lg">
                        {prediction.team_a.label}
                      </p>
                      <p className="mt-1 font-mono text-xs tabular-nums text-ink-muted">
                        Avg FIP {prediction.team_a.avg_fip_points.toLocaleString("en-US")} · Synergy{" "}
                        {prediction.team_a.duo_synergy_score.toFixed(1)}
                      </p>
                    </div>
                    <div
                      aria-hidden="true"
                      className="order-1 flex h-12 w-14 shrink-0 items-center justify-center rounded-md border border-court bg-surface font-mono text-xs font-semibold text-court-bright md:order-2"
                    >
                      {getPairMonogram(
                        prediction.team_a.left_player.short_name,
                        prediction.team_a.right_player.short_name,
                      )}
                    </div>
                  </div>

                  {/* Center Probability Readout */}
                  <div className="flex flex-col items-center justify-center px-2 text-center">
                    <p className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-ink sm:text-4xl">
                      <span
                        className={
                          prediction.predicted_winner === "A"
                            ? "text-volt"
                            : "text-ink"
                        }
                      >
                        {prediction.team_a.win_probability_pct.toFixed(1)}%
                      </span>
                      <span aria-hidden="true" className="mx-2.5 text-ink-muted">-</span>
                      <span
                        className={
                          prediction.predicted_winner === "B"
                            ? "text-volt"
                            : "text-ink"
                        }
                      >
                        {prediction.team_b.win_probability_pct.toFixed(1)}%
                      </span>
                    </p>
                    <p className="mt-1.5 font-mono text-xs tabular-nums text-ink-muted">
                      Margin +{prediction.confidence_margin_pct.toFixed(1)} pts ·{" "}
                      {prediction.historical_h2h_matches > 0
                        ? `DB H2H ${prediction.historical_team_a_wins}-${prediction.historical_team_b_wins} (${prediction.historical_h2h_matches}m)`
                        : "First simulated meeting"}
                    </p>
                  </div>

                  {/* Team B */}
                  <div className="flex items-center gap-3.5">
                    <div
                      aria-hidden="true"
                      className="flex h-12 w-14 shrink-0 items-center justify-center rounded-md border border-divider-muted bg-surface font-mono text-xs font-semibold text-ink"
                    >
                      {getPairMonogram(
                        prediction.team_b.left_player.short_name,
                        prediction.team_b.right_player.short_name,
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                          Team B
                        </p>
                        {prediction.predicted_winner === "B" && (
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-volt">
                            Predicted Winner
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-base font-semibold tracking-tight text-ink sm:text-lg">
                        {prediction.team_b.label}
                      </p>
                      <p className="mt-1 font-mono text-xs tabular-nums text-ink-muted">
                        Avg FIP {prediction.team_b.avg_fip_points.toLocaleString("en-US")} · Synergy{" "}
                        {prediction.team_b.duo_synergy_score.toFixed(1)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Full-Width Probability Bar */}
                <div
                  role="img"
                  aria-label={`Win probability bar: ${prediction.team_a.label} ${prediction.team_a.win_probability_pct.toFixed(1)}% versus ${prediction.team_b.label} ${prediction.team_b.win_probability_pct.toFixed(1)}%`}
                  className="mt-5 flex h-2.5 w-full overflow-hidden rounded-xs bg-hairline"
                >
                  <div
                    className="bg-court"
                    style={{ width: `${prediction.team_a.win_probability_pct}%` }}
                  />
                  <div
                    className="bg-control"
                    style={{ width: `${prediction.team_b.win_probability_pct}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Middle Asymmetric 8/4 Panel: Unified Deciding Factors + Duo Chemistry Context */}
        {prediction && !predLoading && !predError && (
          <>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              {/* Left (8 cols): Top 3 Deciding Factors with integrated importance bars */}
              <section
                aria-labelledby="top-factors-heading"
                className="min-w-0 overflow-hidden rounded-lg border border-hairline bg-surface xl:col-span-8"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline p-4 sm:p-5">
                  <h2
                    id="top-factors-heading"
                    className="text-base font-semibold tracking-tight text-ink"
                  >
                    Top 3 Deciding Factors
                  </h2>
                  <p className="font-mono text-xs tabular-nums text-ink-muted">
                    XGBoost feature weight &amp; pair delta
                  </p>
                </div>

                <div className="divide-y divide-hairline">
                  {prediction.top_factors.map((factor, idx) => (
                    <div key={factor.feature_key} className="space-y-2.5 px-4 py-3.5 sm:px-5">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="min-w-0 truncate text-[13px] font-semibold text-ink">
                          <span className="mr-2 font-mono text-xs text-court-bright">
                            0{idx + 1}
                          </span>
                          {factor.label}
                        </p>
                        <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-court-bright">
                          {factor.importance_pct.toFixed(1)}% weight
                        </span>
                      </div>

                      <div
                        role="img"
                        aria-label={`${factor.label}: ${factor.importance_pct.toFixed(1)}% XGBoost importance`}
                        className="h-1.5 w-full overflow-hidden rounded-xs bg-surface-elevated"
                      >
                        <div
                          className={`h-full rounded-xs ${
                            idx === 0 ? "bg-court" : "bg-court/80"
                          }`}
                          style={{
                            width: `${Math.max(4, Math.min(100, factor.importance_pct))}%`,
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-3 font-mono text-xs tabular-nums">
                        <span
                          className={
                            factor.favored_team === "A"
                              ? "font-semibold text-volt"
                              : "text-ink"
                          }
                        >
                          A: {factor.team_a_value}
                        </span>
                        <span className="truncate font-sans text-[11px] text-ink-muted">
                          {factor.delta_summary}
                        </span>
                        <span
                          className={
                            factor.favored_team === "B"
                              ? "font-semibold text-volt"
                              : "text-ink"
                          }
                        >
                          B: {factor.team_b_value}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Right (4 cols): Duo Chemistry & Model Validation Ledger */}
              <section
                aria-labelledby="chemistry-context-heading"
                className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-hairline bg-surface xl:col-span-4"
              >
                <div className="border-b border-hairline p-4 sm:p-5">
                  <h2
                    id="chemistry-context-heading"
                    className="text-base font-semibold tracking-tight text-ink"
                  >
                    Duo Chemistry &amp; Model
                  </h2>
                </div>

                <dl className="flex-1 divide-y divide-hairline font-mono text-xs tabular-nums">
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <dt className="font-sans text-ink-muted">Team A Shared Matches</dt>
                    <dd className="font-semibold text-court-bright">
                      {prediction.team_a.duo_matches_together}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <dt className="font-sans text-ink-muted">Team B Shared Matches</dt>
                    <dd className="font-semibold text-ink">
                      {prediction.team_b.duo_matches_together}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <dt className="font-sans text-ink-muted">Historical H2H</dt>
                    <dd className="font-semibold text-ink">
                      {prediction.historical_h2h_matches > 0
                        ? `${prediction.historical_team_a_wins}-${prediction.historical_team_b_wins} (${prediction.historical_h2h_matches}m)`
                        : "First meeting"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <dt className="font-sans text-ink-muted">Validation Accuracy</dt>
                    <dd className="font-semibold text-ink">
                      {prediction.model_accuracy_pct.toFixed(1)}%
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <dt className="font-sans text-ink-muted">ROC-AUC / Sample</dt>
                    <dd className="font-semibold text-ink">
                      {prediction.model_roc_auc.toFixed(4)} · {prediction.matches_trained}m
                    </dd>
                  </div>
                </dl>
              </section>
            </div>

            {/* Bottom Panel: Bidirectional Tug-of-War Duo Comparison */}
            <section
              aria-labelledby="duo-tug-heading"
              className="rounded-lg border border-hairline bg-surface p-4 sm:p-5"
            >
              <div className="border-b border-hairline pb-3.5">
                <h2
                  id="duo-tug-heading"
                  className="text-base font-semibold tracking-tight text-ink"
                >
                  Pair Matchup Stats (Tug-of-War)
                </h2>
              </div>

              <div className="mt-4">
                <TugOfWarStats
                  leftTeamLabel={prediction.team_a.label}
                  rightTeamLabel={prediction.team_b.label}
                  rows={tugRows}
                />
              </div>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
