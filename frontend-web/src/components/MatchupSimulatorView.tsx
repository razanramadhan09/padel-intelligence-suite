"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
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
import { TelemetrySelect } from "@/components/TelemetrySelect";
import { TugOfWarStats, type TugOfWarRow } from "@/components/TugOfWarStats";
import {
  fetchHealth,
  fetchPlayers,
  postPredictMatchup,
} from "@/lib/api";
import type {
  CourtType,
  HealthResponse,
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
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthStatus, setHealthStatus] = useState<"loading" | "connected" | "offline">("loading");
  const [healthTick, setHealthTick] = useState(0);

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

  // 2. Load ranked players & seed default Final Rematch matchup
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

  // 3. Run XGBoost prediction whenever 4 distinct players or court_type changes
  useEffect(() => {
    if (
      teamALeft === null ||
      teamARight === null ||
      teamBLeft === null ||
      teamBRight === null
    ) {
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
  }, [teamALeft, teamARight, teamBLeft, teamBRight, courtType, predTick]);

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

  const factorChartData = useMemo(
    () =>
      prediction?.top_factors.map((f) => ({
        name: f.label.replace(" Differential", ""),
        importance: f.importance_pct,
      })) ?? [],
    [prediction],
  );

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
    <AppShell
      activeModule="matchup-simulator"
      health={health}
      healthStatus={healthStatus}
      onRetryHealth={() => setHealthTick((t) => t + 1)}
    >
      {/* Page Header & Quick Matchup Presets */}
      <header className="border-b border-[#27272A] bg-[#09090B] px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
              Module 03 / XGBoost Duo Synergy
            </p>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-[#FAFAFA] sm:text-2xl">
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
                  className="min-h-[44px] rounded-md border border-[#71717A] bg-[#121215] px-3 text-xs font-medium text-[#FAFAFA] transition-colors duration-150 hover:border-[#0284C7] hover:bg-[#18181B]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Precision Telemetry Bento Grid */}
      <div className="mx-auto max-w-[1440px] space-y-4 p-4 sm:p-5">
        {/* Top Panel: Duo Builder + Broadcast Prediction Scoreboard */}
        <section
          aria-label="Matchup builder and win probability scoreboard"
          className="rounded-lg border border-[#27272A] bg-[#121215]"
        >
          {/* Duo Builder Row */}
          <div className="border-b border-[#27272A] p-4 sm:p-5">
            {playersError ? (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-[#FAFAFA]">
                  Failed to load player roster: {playersError}
                </p>
                <button
                  type="button"
                  onClick={() => setPlayersTick((t) => t + 1)}
                  className="min-h-[44px] rounded-md border border-[#71717A] bg-[#09090B] px-3.5 text-xs font-medium text-[#FAFAFA]"
                >
                  Retry Roster
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_auto_1fr] xl:items-end">
                {/* Team A Selector */}
                <div className="min-w-0 rounded-md border border-[#27272A] bg-[#09090B] p-3.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#38BDF8]">
                    Team A (Court Blue)
                  </p>
                  <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="min-w-0">
                      <label
                        htmlFor="team-a-left-select"
                        className="block text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]"
                      >
                        Left Side (Reves)
                      </label>
                      <div className="mt-1">
                        <TelemetrySelect
                          id="team-a-left-select"
                          surface="card"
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
                        className="block text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]"
                      >
                        Right Side (Drive)
                      </label>
                      <div className="mt-1">
                        <TelemetrySelect
                          id="team-a-right-select"
                          surface="card"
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
                <div className="flex flex-col items-stretch justify-end gap-2.5 xl:items-center">
                  <fieldset>
                    <legend className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA] xl:text-center">
                      Court Condition
                    </legend>
                    <div className="mt-1 inline-flex w-full rounded-md border border-[#71717A] bg-[#09090B] p-0.5 xl:w-auto">
                      {(["outdoor", "indoor"] as CourtType[]).map((ct) => {
                        const active = courtType === ct;
                        return (
                          <button
                            key={ct}
                            type="button"
                            onClick={() => setCourtType(ct)}
                            aria-pressed={active}
                            className={`min-h-[40px] flex-1 rounded-xs px-3.5 text-xs font-medium transition-colors duration-150 xl:flex-none ${
                              active
                                ? "bg-[#0284C7] font-semibold text-[#09090B]"
                                : "text-[#A1A1AA] hover:text-[#FAFAFA]"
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
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[#71717A] bg-[#09090B] px-3.5 text-xs font-medium text-[#FAFAFA] hover:border-[#FAFAFA] hover:bg-[#18181B]"
                  >
                    <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                    <span>Swap Teams</span>
                  </button>
                </div>

                {/* Team B Selector */}
                <div className="min-w-0 rounded-md border border-[#27272A] bg-[#09090B] p-3.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                    Team B (Zinc Reference)
                  </p>
                  <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="min-w-0">
                      <label
                        htmlFor="team-b-left-select"
                        className="block text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]"
                      >
                        Left Side (Reves)
                      </label>
                      <div className="mt-1">
                        <TelemetrySelect
                          id="team-b-left-select"
                          surface="card"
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
                        className="block text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]"
                      >
                        Right Side (Drive)
                      </label>
                      <div className="mt-1">
                        <TelemetrySelect
                          id="team-b-right-select"
                          surface="card"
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
          <div className="p-4 sm:p-5">
            {predLoading ? (
              <p className="text-sm text-[#A1A1AA]">
                Running XGBoost matchup inference across FIP differential, W/UE ratio, and duo synergy...
              </p>
            ) : predError ? (
              <div>
                <p className="text-sm text-[#FAFAFA]">
                  Prediction unavailable: {predError}
                </p>
                <button
                  type="button"
                  onClick={() => setPredTick((t) => t + 1)}
                  className="mt-3 min-h-[44px] rounded-md border border-[#71717A] bg-[#09090B] px-3.5 text-xs font-medium text-[#FAFAFA] hover:bg-[#18181B]"
                >
                  Retry Prediction
                </button>
              </div>
            ) : !prediction ? (
              <p className="text-sm text-[#A1A1AA]">
                Select four distinct players above to compute win probability.
              </p>
            ) : (
              <div className="rounded-md border border-[#27272A] bg-[#09090B] p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#27272A] pb-3 font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                  <span>
                    XGBoost Win Probability ({prediction.court_type === "indoor" ? "Indoor" : "Outdoor"})
                  </span>
                  <span className="tabular-nums">
                    Val Acc {prediction.model_accuracy_pct.toFixed(1)}% · ROC-AUC{" "}
                    {prediction.model_roc_auc.toFixed(4)} · {prediction.matches_trained} Matches
                  </span>
                </div>

                {/* 3-Column Broadcast Prediction Display */}
                <div className="mt-5 grid grid-cols-1 items-center gap-5 md:grid-cols-[1fr_auto_1fr]">
                  {/* Team A */}
                  <div className="flex items-center gap-3.5 md:justify-end md:text-right">
                    <div className="order-2 min-w-0 md:order-1">
                      <div className="flex flex-wrap items-center gap-2 md:justify-end">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-[#38BDF8]">
                          Team A
                        </p>
                        {prediction.predicted_winner === "A" && (
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#A3E635]">
                            Predicted Winner
                          </span>
                        )}
                      </div>
                      <h2 className="mt-0.5 truncate text-base font-semibold tracking-tight text-[#FAFAFA] sm:text-lg">
                        {prediction.team_a.label}
                      </h2>
                      <p className="mt-1 font-mono text-xs tabular-nums text-[#A1A1AA]">
                        Avg FIP {prediction.team_a.avg_fip_points.toLocaleString("en-US")} · Synergy{" "}
                        {prediction.team_a.duo_synergy_score.toFixed(1)}
                      </p>
                    </div>
                    <div
                      aria-hidden="true"
                      className="order-1 flex h-12 w-14 shrink-0 items-center justify-center rounded-md border border-[#0284C7] bg-[#121215] font-mono text-xs font-semibold text-[#38BDF8] md:order-2"
                    >
                      {getPairMonogram(
                        prediction.team_a.left_player.short_name,
                        prediction.team_a.right_player.short_name,
                      )}
                    </div>
                  </div>

                  {/* Center Probability Readout */}
                  <div className="flex flex-col items-center justify-center px-2 text-center">
                    <p className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-[#FAFAFA] sm:text-4xl">
                      <span
                        className={
                          prediction.predicted_winner === "A"
                            ? "text-[#A3E635]"
                            : "text-[#FAFAFA]"
                        }
                      >
                        {prediction.team_a.win_probability_pct.toFixed(1)}%
                      </span>
                      <span className="mx-2.5 text-[#52525B]">-</span>
                      <span
                        className={
                          prediction.predicted_winner === "B"
                            ? "text-[#A3E635]"
                            : "text-[#FAFAFA]"
                        }
                      >
                        {prediction.team_b.win_probability_pct.toFixed(1)}%
                      </span>
                    </p>
                    <p className="mt-1.5 font-mono text-xs tabular-nums text-[#A1A1AA]">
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
                      className="flex h-12 w-14 shrink-0 items-center justify-center rounded-md border border-[#52525B] bg-[#121215] font-mono text-xs font-semibold text-[#FAFAFA]"
                    >
                      {getPairMonogram(
                        prediction.team_b.left_player.short_name,
                        prediction.team_b.right_player.short_name,
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                          Team B
                        </p>
                        {prediction.predicted_winner === "B" && (
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#A3E635]">
                            Predicted Winner
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-base font-semibold tracking-tight text-[#FAFAFA] sm:text-lg">
                        {prediction.team_b.label}
                      </p>
                      <p className="mt-1 font-mono text-xs tabular-nums text-[#A1A1AA]">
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
                  className="mt-5 flex h-2.5 w-full overflow-hidden rounded-xs bg-[#27272A]"
                >
                  <div
                    className="bg-[#0284C7]"
                    style={{ width: `${prediction.team_a.win_probability_pct}%` }}
                  />
                  <div
                    className="bg-[#71717A]"
                    style={{ width: `${prediction.team_b.win_probability_pct}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Middle 2-Column Bento Panel: Top 3 Deciding Factors + Importance Chart */}
        {prediction && !predLoading && !predError && (
          <>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              {/* Left (6 cols): Top 3 Deciding Factors */}
              <section
                aria-labelledby="top-factors-heading"
                className="min-w-0 rounded-lg border border-[#27272A] bg-[#121215] p-4 sm:p-5 xl:col-span-6"
              >
                <div className="border-b border-[#27272A] pb-3.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                    Model Attribution
                  </p>
                  <h2
                    id="top-factors-heading"
                    className="mt-0.5 text-base font-semibold tracking-tight text-[#FAFAFA]"
                  >
                    Top 3 Deciding Factors
                  </h2>
                </div>

                <div className="mt-4 divide-y divide-[#27272A] rounded-md border border-[#27272A] bg-[#09090B]">
                  {prediction.top_factors.map((factor, idx) => (
                    <div key={factor.feature_key} className="p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] font-semibold text-[#FAFAFA]">
                          <span className="mr-2 font-mono text-xs text-[#38BDF8]">
                            0{idx + 1}
                          </span>
                          {factor.label}
                        </p>
                        <span className="shrink-0 rounded-md border border-[#0284C7]/70 bg-[#121215] px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#FAFAFA]">
                          {factor.importance_pct.toFixed(1)}%
                        </span>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-3 font-mono text-xs tabular-nums">
                        <span
                          className={
                            factor.favored_team === "A"
                              ? "font-semibold text-[#A3E635]"
                              : "text-[#FAFAFA]"
                          }
                        >
                          A: {factor.team_a_value}
                        </span>
                        <span className="truncate text-[11px] font-sans text-[#A1A1AA]">
                          {factor.delta_summary}
                        </span>
                        <span
                          className={
                            factor.favored_team === "B"
                              ? "font-semibold text-[#A3E635]"
                              : "text-[#FAFAFA]"
                          }
                        >
                          B: {factor.team_b_value}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Right (6 cols): XGBoost Importance BarChart + Duo Chemistry Summary */}
              <section
                aria-labelledby="importance-chart-heading"
                className="min-w-0 rounded-lg border border-[#27272A] bg-[#121215] p-4 sm:p-5 xl:col-span-6"
              >
                <div className="border-b border-[#27272A] pb-3.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                    XGBoost Feature Weights
                  </p>
                  <h2
                    id="importance-chart-heading"
                    className="mt-0.5 text-base font-semibold tracking-tight text-[#FAFAFA]"
                  >
                    Global Decision Weights &amp; Chemistry
                  </h2>
                </div>

                <div className="mt-4 h-[195px] w-full min-w-0 rounded-md border border-[#27272A] bg-[#09090B] p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={factorChartData}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid
                        stroke="#27272A"
                        strokeDasharray="2 2"
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        domain={[0, 100]}
                        stroke="#A1A1AA"
                        tick={{
                          fill: "#A1A1AA",
                          fontSize: 11,
                          fontFamily: "var(--font-jetbrains-mono)",
                        }}
                        tickFormatter={(val: number) => `${val}%`}
                        tickLine={false}
                        axisLine={{ stroke: "#27272A" }}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={142}
                        stroke="#A1A1AA"
                        tick={{ fill: "#FAFAFA", fontSize: 11 }}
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
                        formatter={(value: number) => [
                          `${Number(value).toFixed(1)}%`,
                          "XGBoost Importance",
                        ]}
                      />
                      <Bar
                        dataKey="importance"
                        fill="#0284C7"
                        barSize={18}
                        radius={[0, 2, 2, 0]}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-3 font-mono text-xs tabular-nums">
                  <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3">
                    <dt className="text-[10px] uppercase tracking-wider text-[#38BDF8]">
                      Team A Shared Matches
                    </dt>
                    <dd className="mt-1 text-base font-semibold text-[#FAFAFA]">
                      {prediction.team_a.duo_matches_together} matches
                    </dd>
                  </div>
                  <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3">
                    <dt className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                      Team B Shared Matches
                    </dt>
                    <dd className="mt-1 text-base font-semibold text-[#FAFAFA]">
                      {prediction.team_b.duo_matches_together} matches
                    </dd>
                  </div>
                </dl>
              </section>
            </div>

            {/* Bottom Panel: Bidirectional Tug-of-War Duo Comparison */}
            <section
              aria-labelledby="duo-tug-heading"
              className="rounded-lg border border-[#27272A] bg-[#121215] p-4 sm:p-5"
            >
              <div className="border-b border-[#27272A] pb-3.5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                  Duo Telemetry Breakdown
                </p>
                <h2
                  id="duo-tug-heading"
                  className="mt-0.5 text-base font-semibold tracking-tight text-[#FAFAFA]"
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
