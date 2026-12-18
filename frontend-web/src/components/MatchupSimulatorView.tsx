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

  const ledgerRows = useMemo(() => {
    if (!prediction) return [];
    const a = prediction.team_a;
    const b = prediction.team_b;
    return [
      {
        label: "Average FIP Points",
        aVal: a.avg_fip_points.toLocaleString("en-US"),
        bVal: b.avg_fip_points.toLocaleString("en-US"),
        leader: a.avg_fip_points === b.avg_fip_points ? "even" : a.avg_fip_points > b.avg_fip_points ? "A" : "B",
      },
      {
        label: "Winner / UE Ratio",
        aVal: a.winner_error_ratio.toFixed(2),
        bVal: b.winner_error_ratio.toFixed(2),
        leader: a.winner_error_ratio === b.winner_error_ratio ? "even" : a.winner_error_ratio > b.winner_error_ratio ? "A" : "B",
      },
      {
        label: `${prediction.court_type === "indoor" ? "Indoor" : "Outdoor"} Win Rate`,
        aVal: `${a.court_win_rate_pct.toFixed(1)}%`,
        bVal: `${b.court_win_rate_pct.toFixed(1)}%`,
        leader: a.court_win_rate_pct === b.court_win_rate_pct ? "even" : a.court_win_rate_pct > b.court_win_rate_pct ? "A" : "B",
      },
      {
        label: "Duo Synergy Index",
        aVal: `${a.duo_synergy_score.toFixed(1)}`,
        bVal: `${b.duo_synergy_score.toFixed(1)}`,
        leader: a.duo_synergy_score === b.duo_synergy_score ? "even" : a.duo_synergy_score > b.duo_synergy_score ? "A" : "B",
      },
      {
        label: "Net Dominance",
        aVal: `${a.net_win_pct.toFixed(1)}%`,
        bVal: `${b.net_win_pct.toFixed(1)}%`,
        leader: a.net_win_pct === b.net_win_pct ? "even" : a.net_win_pct > b.net_win_pct ? "A" : "B",
      },
      {
        label: "Overhead Smashes / Match",
        aVal: a.avg_smashes.toFixed(1),
        bVal: b.avg_smashes.toFixed(1),
        leader: a.avg_smashes === b.avg_smashes ? "even" : a.avg_smashes > b.avg_smashes ? "A" : "B",
      },
      {
        label: "Matches Together",
        aVal: String(a.duo_matches_together),
        bVal: String(b.duo_matches_together),
        leader: a.duo_matches_together === b.duo_matches_together ? "even" : a.duo_matches_together > b.duo_matches_together ? "A" : "B",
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

      <div className="mx-auto max-w-[1440px]">
        {/* Duo Builder Controls */}
        <section
          aria-label="Team matchup builder"
          className="border-b border-[#27272A] bg-[#121215] p-4 sm:p-5"
        >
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
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_auto_1fr] lg:items-end">
              {/* Team A Selector */}
              <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3.5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#38BDF8]">
                  Team A (Court Blue)
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="team-a-left-select"
                      className="block text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]"
                    >
                      Left Side (Reves)
                    </label>
                    <select
                      id="team-a-left-select"
                      value={teamALeft ?? ""}
                      onChange={(e) => setTeamALeft(Number(e.target.value))}
                      disabled={playersLoading || players.length === 0}
                      className="mt-1 h-11 w-full rounded-md border border-[#71717A] bg-[#121215] px-3 py-2 text-[13px] text-[#FAFAFA] hover:border-[#FAFAFA]"
                    >
                      {renderPlayerOptions("left", [teamARight, teamBLeft, teamBRight])}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="team-a-right-select"
                      className="block text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]"
                    >
                      Right Side (Drive)
                    </label>
                    <select
                      id="team-a-right-select"
                      value={teamARight ?? ""}
                      onChange={(e) => setTeamARight(Number(e.target.value))}
                      disabled={playersLoading || players.length === 0}
                      className="mt-1 h-11 w-full rounded-md border border-[#71717A] bg-[#121215] px-3 py-2 text-[13px] text-[#FAFAFA] hover:border-[#FAFAFA]"
                    >
                      {renderPlayerOptions("right", [teamALeft, teamBLeft, teamBRight])}
                    </select>
                  </div>
                </div>
              </div>

              {/* Center Controls: Court Condition + Swap */}
              <div className="flex flex-col items-stretch justify-end gap-2.5 lg:items-center">
                <fieldset>
                  <legend className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA] lg:text-center">
                    Court Condition
                  </legend>
                  <div className="mt-1 inline-flex w-full rounded-md border border-[#71717A] bg-[#09090B] p-0.5 lg:w-auto">
                    {(["outdoor", "indoor"] as CourtType[]).map((ct) => {
                      const active = courtType === ct;
                      return (
                        <button
                          key={ct}
                          type="button"
                          onClick={() => setCourtType(ct)}
                          aria-pressed={active}
                          className={`min-h-[40px] flex-1 rounded-xs px-3.5 text-xs font-medium transition-colors duration-150 lg:flex-none ${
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
              <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3.5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                  Team B (Zinc Reference)
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="team-b-left-select"
                      className="block text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]"
                    >
                      Left Side (Reves)
                    </label>
                    <select
                      id="team-b-left-select"
                      value={teamBLeft ?? ""}
                      onChange={(e) => setTeamBLeft(Number(e.target.value))}
                      disabled={playersLoading || players.length === 0}
                      className="mt-1 h-11 w-full rounded-md border border-[#71717A] bg-[#121215] px-3 py-2 text-[13px] text-[#FAFAFA] hover:border-[#FAFAFA]"
                    >
                      {renderPlayerOptions("left", [teamALeft, teamARight, teamBRight])}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="team-b-right-select"
                      className="block text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]"
                    >
                      Right Side (Drive)
                    </label>
                    <select
                      id="team-b-right-select"
                      value={teamBRight ?? ""}
                      onChange={(e) => setTeamBRight(Number(e.target.value))}
                      disabled={playersLoading || players.length === 0}
                      className="mt-1 h-11 w-full rounded-md border border-[#71717A] bg-[#121215] px-3 py-2 text-[13px] text-[#FAFAFA] hover:border-[#FAFAFA]"
                    >
                      {renderPlayerOptions("right", [teamALeft, teamARight, teamBLeft])}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Prediction Output Body */}
        {predLoading ? (
          <section className="border-b border-[#27272A] bg-[#121215] p-5">
            <p className="text-sm text-[#A1A1AA]">
              Running XGBoost matchup inference across FIP differential, W/UE ratio, and duo synergy...
            </p>
          </section>
        ) : predError ? (
          <section className="border-b border-[#27272A] bg-[#121215] p-5">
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
          </section>
        ) : !prediction ? (
          <section className="border-b border-[#27272A] bg-[#121215] p-5">
            <p className="text-sm text-[#A1A1AA]">
              Select four distinct players above to compute win probability.
            </p>
          </section>
        ) : (
          <>
            {/* Focal Panel: Win Probability Split Bar */}
            <section
              aria-labelledby="win-prob-heading"
              className="border-b border-[#27272A] bg-[#121215] p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                    XGBoost Win Probability ({prediction.court_type === "indoor" ? "Indoor" : "Outdoor"})
                  </p>
                  <h2
                    id="win-prob-heading"
                    className="mt-0.5 text-base font-semibold tracking-tight text-[#FAFAFA]"
                  >
                    {prediction.team_a.label} vs {prediction.team_b.label}
                  </h2>
                </div>
                <p className="font-mono text-xs tabular-nums text-[#A1A1AA]">
                  Model Val Acc {prediction.model_accuracy_pct.toFixed(1)}% | ROC-AUC{" "}
                  {prediction.model_roc_auc.toFixed(4)} | {prediction.matches_trained} Matches
                </p>
              </div>

              <div className="mt-4 rounded-md border border-[#27272A] bg-[#09090B] p-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-[#38BDF8]">
                        Team A
                      </p>
                      {prediction.predicted_winner === "A" && (
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#A3E635]">
                          Predicted Winner
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-sm font-semibold text-[#FAFAFA]">
                      {prediction.team_a.label}
                    </p>
                    <p
                      className={`mt-1 font-mono text-3xl font-semibold tabular-nums ${
                        prediction.predicted_winner === "A"
                          ? "text-[#A3E635]"
                          : "text-[#FAFAFA]"
                      }`}
                    >
                      {prediction.team_a.win_probability_pct.toFixed(1)}%
                    </p>
                  </div>

                  <div className="sm:text-center">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                      Probability Margin
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#FAFAFA]">
                      +{prediction.confidence_margin_pct.toFixed(1)} pts
                    </p>
                    <p className="mt-1 font-mono text-xs tabular-nums text-[#A1A1AA]">
                      {prediction.historical_h2h_matches > 0
                        ? `DB H2H: ${prediction.historical_team_a_wins}-${prediction.historical_team_b_wins} (${prediction.historical_h2h_matches}m)`
                        : "First simulated meeting in DB"}
                    </p>
                  </div>

                  <div className="sm:text-right">
                    <div className="flex items-center gap-2 sm:justify-end">
                      {prediction.predicted_winner === "B" && (
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#A3E635]">
                          Predicted Winner
                        </span>
                      )}
                      <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                        Team B
                      </p>
                    </div>
                    <p className="mt-0.5 text-sm font-semibold text-[#FAFAFA]">
                      {prediction.team_b.label}
                    </p>
                    <p
                      className={`mt-1 font-mono text-3xl font-semibold tabular-nums ${
                        prediction.predicted_winner === "B"
                          ? "text-[#A3E635]"
                          : "text-[#FAFAFA]"
                      }`}
                    >
                      {prediction.team_b.win_probability_pct.toFixed(1)}%
                    </p>
                  </div>
                </div>

                {/* Probability Bar */}
                <div
                  role="img"
                  aria-label={`Win probability bar: ${prediction.team_a.label} ${prediction.team_a.win_probability_pct.toFixed(1)}% versus ${prediction.team_b.label} ${prediction.team_b.win_probability_pct.toFixed(1)}%`}
                  className="mt-4 flex h-3 w-full overflow-hidden rounded-xs bg-[#27272A]"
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
            </section>

            {/* Asymmetric 7/5 Grid: Top 3 Deciding Factors + Duo Synergy Telemetry Ledger */}
            <section className="grid grid-cols-1 divide-y divide-[#27272A] bg-[#121215] xl:grid-cols-12 xl:divide-x xl:divide-y-0">
              {/* Left (7 cols): Top 3 XGBoost Feature Importance Factors */}
              <div className="min-w-0 p-4 sm:p-5 xl:col-span-7">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                  XGBoost Feature Importance
                </p>
                <h2 className="mt-0.5 text-base font-semibold tracking-tight text-[#FAFAFA]">
                  Top 3 Deciding Factors
                </h2>

                <div className="mt-4 space-y-2.5">
                  {prediction.top_factors.map((factor, idx) => (
                    <div
                      key={factor.feature_key}
                      className="rounded-md border border-[#27272A] bg-[#09090B] p-3.5"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-[13px] font-semibold text-[#FAFAFA]">
                          <span className="mr-2 font-mono text-xs text-[#38BDF8]">
                            0{idx + 1}
                          </span>
                          {factor.label}
                        </p>
                        <span className="font-mono text-xs font-semibold tabular-nums text-[#FAFAFA]">
                          Weight {factor.importance_pct.toFixed(1)}%
                        </span>
                      </div>

                      <div className="mt-2 grid grid-cols-2 gap-3 font-mono text-xs tabular-nums">
                        <div className="rounded-md border border-[#27272A] bg-[#121215] px-2.5 py-2">
                          <p className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                            Team A
                          </p>
                          <p
                            className={`mt-0.5 text-sm font-semibold ${
                              factor.favored_team === "A"
                                ? "text-[#A3E635]"
                                : "text-[#FAFAFA]"
                            }`}
                          >
                            {factor.team_a_value}
                          </p>
                        </div>
                        <div className="rounded-md border border-[#27272A] bg-[#121215] px-2.5 py-2">
                          <p className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                            Team B
                          </p>
                          <p
                            className={`mt-0.5 text-sm font-semibold ${
                              factor.favored_team === "B"
                                ? "text-[#A3E635]"
                                : "text-[#FAFAFA]"
                            }`}
                          >
                            {factor.team_b_value}
                          </p>
                        </div>
                      </div>

                      <p className="mt-2 text-xs text-[#A1A1AA]">
                        {factor.delta_summary}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 h-[190px] w-full min-w-0 rounded-md border border-[#27272A] bg-[#09090B] p-3">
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
                        width={140}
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
              </div>

              {/* Right (5 cols): Side-by-Side Duo Synergy Telemetry */}
              <div className="min-w-0 p-4 sm:p-5 xl:col-span-5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                  Pair Comparison Matrix
                </p>
                <h2 className="mt-0.5 text-base font-semibold tracking-tight text-[#FAFAFA]">
                  Duo Synergy &amp; Feature Ledger
                </h2>

                <div className="mt-4 overflow-hidden rounded-md border border-[#27272A] bg-[#09090B]">
                  <div className="grid grid-cols-[1fr_auto_auto] gap-3 border-b border-[#27272A] px-3.5 py-2.5 text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                    <span>Metric</span>
                    <span className="w-20 text-right text-[#38BDF8]">Team A</span>
                    <span className="w-20 text-right">Team B</span>
                  </div>
                  <div className="divide-y divide-[#27272A]">
                    {ledgerRows.map((row) => (
                      <div
                        key={row.label}
                        className="grid grid-cols-[1fr_auto_auto] items-center gap-3 px-3.5 py-3 text-[13px]"
                      >
                        <span className="text-[#A1A1AA]">{row.label}</span>
                        <span
                          className={`w-20 text-right font-mono text-xs font-semibold tabular-nums ${
                            row.leader === "A" ? "text-[#A3E635]" : "text-[#FAFAFA]"
                          }`}
                        >
                          {row.aVal}
                        </span>
                        <span
                          className={`w-20 text-right font-mono text-xs font-semibold tabular-nums ${
                            row.leader === "B" ? "text-[#A3E635]" : "text-[#FAFAFA]"
                          }`}
                        >
                          {row.bVal}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
