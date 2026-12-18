"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { FipTrendSection } from "@/components/FipTrendSection";
import { HeadToHeadSection } from "@/components/HeadToHeadSection";
import { MatchHistorySection } from "@/components/MatchHistorySection";
import {
  fetchHeadToHead,
  fetchHealth,
  fetchMatches,
  fetchPairs,
  fetchPlayers,
} from "@/lib/api";
import type {
  CourtType,
  CourtTypeFilter,
  HeadToHeadResponse,
  HealthResponse,
  MatchRecord,
  PairOption,
  PlayerSummary,
} from "@/types/padel";

const MATCHES_PAGE_SIZE = 12;

export function TacticalDashboard() {
  const [courtFilter, setCourtFilter] = useState<CourtTypeFilter>("all");
  const [seasonFilter, setSeasonFilter] = useState<number | null>(null);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthStatus, setHealthStatus] = useState<"loading" | "connected" | "offline">("loading");
  const [healthTick, setHealthTick] = useState(0);

  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [latestRankingDate, setLatestRankingDate] = useState<string | null>(null);
  const [playersLoading, setPlayersLoading] = useState(true);
  const [playersError, setPlayersError] = useState<string | null>(null);
  const [playersTick, setPlayersTick] = useState(0);

  const [pairs, setPairs] = useState<PairOption[]>([]);
  const [selectedPairAKey, setSelectedPairAKey] = useState<string>("");
  const [selectedPairBKey, setSelectedPairBKey] = useState<string>("");

  const [headToHead, setHeadToHead] = useState<HeadToHeadResponse | null>(null);
  const [h2hLoading, setH2hLoading] = useState(true);
  const [h2hError, setH2hError] = useState<string | null>(null);
  const [h2hTick, setH2hTick] = useState(0);

  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [matchesLoading, setMatchesLoading] = useState(true);
  const [matchesLoadingMore, setMatchesLoadingMore] = useState(false);
  const [matchesError, setMatchesError] = useState<string | null>(null);
  const [matchesTick, setMatchesTick] = useState(0);

  const activeCourtParam: CourtType | undefined =
    courtFilter === "all" ? undefined : courtFilter;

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

  // 2. Players & FIP ranking history
  useEffect(() => {
    const controller = new AbortController();
    setPlayersLoading(true);
    setPlayersError(null);
    fetchPlayers(controller.signal)
      .then((data) => {
        setPlayers(data.players);
        setLatestRankingDate(data.latest_ranking_date);
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setPlayersError(err instanceof Error ? err.message : "Unknown error");
      })
      .finally(() => {
        if (!controller.signal.aborted) setPlayersLoading(false);
      });
    return () => controller.abort();
  }, [playersTick]);

  // 3. Active historical pairs for H2H selector
  useEffect(() => {
    const controller = new AbortController();
    fetchPairs(undefined, controller.signal)
      .then((data) => {
        setPairs(data.pairs);
        if (data.pairs.length >= 2) {
          setSelectedPairAKey((prev) => prev || data.pairs[0].pair_key);
          setSelectedPairBKey((prev) => prev || data.pairs[1].pair_key);
        }
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setH2hError(err instanceof Error ? err.message : "Could not load pairs");
        setH2hLoading(false);
      });
    return () => controller.abort();
  }, [h2hTick]);

  // 4. Head-to-Head comparison for selected pairs & court filter
  useEffect(() => {
    if (!selectedPairAKey || !selectedPairBKey || pairs.length < 2) {
      return;
    }
    const pairA = pairs.find((p) => p.pair_key === selectedPairAKey);
    const pairB = pairs.find((p) => p.pair_key === selectedPairBKey);
    if (!pairA || !pairB) return;

    const controller = new AbortController();
    setH2hLoading(true);
    setH2hError(null);

    fetchHeadToHead(
      {
        teamALeftId: pairA.left_player.id,
        teamARightId: pairA.right_player.id,
        teamBLeftId: pairB.left_player.id,
        teamBRightId: pairB.right_player.id,
        courtType: activeCourtParam,
      },
      controller.signal,
    )
      .then((data) => {
        setHeadToHead(data);
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setHeadToHead(null);
        setH2hError(err instanceof Error ? err.message : "Unknown error");
      })
      .finally(() => {
        if (!controller.signal.aborted) setH2hLoading(false);
      });

    return () => controller.abort();
  }, [selectedPairAKey, selectedPairBKey, pairs, activeCourtParam, h2hTick]);

  // 5. Filtered match history
  useEffect(() => {
    const controller = new AbortController();
    setMatchesLoading(true);
    setMatchesError(null);

    fetchMatches(
      {
        courtType: activeCourtParam,
        season: seasonFilter ?? undefined,
        limit: MATCHES_PAGE_SIZE,
        offset: 0,
      },
      controller.signal,
    )
      .then((data) => {
        setMatches(data.matches);
        setTotalMatches(data.total);
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setMatches([]);
        setTotalMatches(0);
        setMatchesError(err instanceof Error ? err.message : "Unknown error");
      })
      .finally(() => {
        if (!controller.signal.aborted) setMatchesLoading(false);
      });

    return () => controller.abort();
  }, [activeCourtParam, seasonFilter, matchesTick]);

  const handleLoadMoreMatches = useCallback(async () => {
    if (matchesLoadingMore) return;
    setMatchesLoadingMore(true);
    try {
      const nextPage = await fetchMatches({
        courtType: activeCourtParam,
        season: seasonFilter ?? undefined,
        limit: MATCHES_PAGE_SIZE,
        offset: matches.length,
      });
      setMatches((prev) => [...prev, ...nextPage.matches]);
      setTotalMatches(nextPage.total);
    } catch (err: unknown) {
      setMatchesError(err instanceof Error ? err.message : "Failed to load more matches");
    } finally {
      setMatchesLoadingMore(false);
    }
  }, [activeCourtParam, seasonFilter, matches.length, matchesLoadingMore]);

  const handleSwapPairs = () => {
    setSelectedPairAKey(selectedPairBKey);
    setSelectedPairBKey(selectedPairAKey);
  };

  const courtOptions: { value: CourtTypeFilter; label: string }[] = [
    { value: "all", label: "All Courts" },
    { value: "indoor", label: "Indoor" },
    { value: "outdoor", label: "Outdoor" },
  ];

  return (
    <AppShell
      health={health}
      healthStatus={healthStatus}
      onRetryHealth={() => setHealthTick((t) => t + 1)}
    >
      {/* Top Telemetry Filter Bar */}
      <header className="border-b border-[#27272A] bg-[#09090B] px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
              Module 01 / Premier Padel &amp; FIP
            </p>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-[#FAFAFA] sm:text-2xl">
              Tactical Dashboard
            </h1>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            {/* Court Condition Segmented Control */}
            <fieldset>
              <legend className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                Court Condition
              </legend>
              <div className="mt-1 inline-flex rounded-md border border-[#71717A] bg-[#121215] p-0.5">
                {courtOptions.map((option) => {
                  const active = courtFilter === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setCourtFilter(option.value)}
                      aria-pressed={active}
                      className={`min-h-[40px] rounded-xs px-3 text-xs font-medium transition-colors duration-150 ${
                        active
                          ? "bg-[#0284C7] font-semibold text-[#09090B]"
                          : "text-[#A1A1AA] hover:text-[#FAFAFA]"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Season Select */}
            <div>
              <label
                htmlFor="season-filter-select"
                className="block text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]"
              >
                Season
              </label>
              <select
                id="season-filter-select"
                value={seasonFilter ?? "all"}
                onChange={(e) => {
                  const raw = e.target.value;
                  setSeasonFilter(raw === "all" ? null : Number(raw));
                }}
                className="mt-1 h-11 rounded-md border border-[#71717A] bg-[#121215] px-3 py-2 font-mono text-xs tabular-nums text-[#FAFAFA] hover:border-[#FAFAFA]"
              >
                <option value="all">All Seasons</option>
                <option value="2026">2026</option>
                <option value="2025">2025</option>
                <option value="2024">2024</option>
              </select>
            </div>
          </div>
        </div>
      </header>

      {/* Hairline-separated Telemetry Panels */}
      <div className="mx-auto max-w-[1440px]">
        <HeadToHeadSection
          pairs={pairs}
          selectedPairAKey={selectedPairAKey}
          selectedPairBKey={selectedPairBKey}
          onSelectPairA={setSelectedPairAKey}
          onSelectPairB={setSelectedPairBKey}
          onSwapPairs={handleSwapPairs}
          courtTypeFilter={courtFilter}
          onResetCourtFilter={() => setCourtFilter("all")}
          headToHead={headToHead}
          loading={h2hLoading}
          error={h2hError}
          onRetry={() => setH2hTick((t) => t + 1)}
        />

        <FipTrendSection
          players={players}
          latestRankingDate={latestRankingDate}
          loading={playersLoading}
          error={playersError}
          onRetry={() => setPlayersTick((t) => t + 1)}
        />

        <MatchHistorySection
          matches={matches}
          totalMatches={totalMatches}
          courtTypeFilter={courtFilter}
          seasonFilter={seasonFilter}
          loading={matchesLoading}
          loadingMore={matchesLoadingMore}
          error={matchesError}
          onRetry={() => setMatchesTick((t) => t + 1)}
          onLoadMore={handleLoadMoreMatches}
        />
      </div>
    </AppShell>
  );
}
