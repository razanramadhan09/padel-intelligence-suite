"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import {
  HeadToHeadMatchStatsCard,
  HeadToHeadScoreboardCard,
} from "@/components/HeadToHeadSection";
import { useLanguage } from "@/components/LanguageProvider";
import { TacticalMiddleBento } from "@/components/TacticalMiddleBento";
import { TelemetrySelect } from "@/components/TelemetrySelect";
import {
  fetchHeadToHead,
  fetchMatches,
  fetchPairs,
  fetchPlayers,
} from "@/lib/api";
import type {
  CourtType,
  CourtTypeFilter,
  HeadToHeadResponse,
  MatchRecord,
  PairOption,
  PlayerSummary,
} from "@/types/padel";

const MATCHES_PAGE_SIZE = 12;
const TACTICAL_STORAGE_KEY = "padel-tactical-state-v1";

interface SavedTacticalState {
  courtFilter?: CourtTypeFilter;
  seasonFilter?: number | null;
  selectedPairAKey?: string;
  selectedPairBKey?: string;
}

export function TacticalDashboard() {
  const { t } = useLanguage();
  const [courtFilter, setCourtFilter] = useState<CourtTypeFilter>("all");
  const [seasonFilter, setSeasonFilter] = useState<number | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [latestRankingDate, setLatestRankingDate] = useState<string | null>(null);
  const [playersLoading, setPlayersLoading] = useState(true);
  const [playersError, setPlayersError] = useState<string | null>(null);
  const [playersTick, setPlayersTick] = useState(0);

  const [pairs, setPairs] = useState<PairOption[]>([]);
  const [selectedPairAKey, setSelectedPairAKey] = useState<string>("");
  const [selectedPairBKey, setSelectedPairBKey] = useState<string>("");

  // Restore saved filters across module navigation
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(TACTICAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedTacticalState;
        if (
          parsed.courtFilter === "all" ||
          parsed.courtFilter === "indoor" ||
          parsed.courtFilter === "outdoor"
        ) {
          setCourtFilter(parsed.courtFilter);
        }
        if (parsed.seasonFilter === null || typeof parsed.seasonFilter === "number") {
          setSeasonFilter(parsed.seasonFilter);
        }
        if (typeof parsed.selectedPairAKey === "string" && parsed.selectedPairAKey) {
          setSelectedPairAKey(parsed.selectedPairAKey);
        }
        if (typeof parsed.selectedPairBKey === "string" && parsed.selectedPairBKey) {
          setSelectedPairBKey(parsed.selectedPairBKey);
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
      const payload: SavedTacticalState = {
        courtFilter,
        seasonFilter,
        selectedPairAKey,
        selectedPairBKey,
      };
      window.sessionStorage.setItem(TACTICAL_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage write errors
    }
  }, [hydrated, courtFilter, seasonFilter, selectedPairAKey, selectedPairBKey]);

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

  // 1. Players & FIP ranking history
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
          const tapiaCoello = data.pairs.find(
            (p) =>
              p.label.toLowerCase().includes("tapia") &&
              p.label.toLowerCase().includes("coello"),
          );
          const augsLebron = data.pairs.find(
            (p) =>
              p.label.toLowerCase().includes("augsburger") &&
              p.label.toLowerCase().includes("lebron"),
          );
          const galanChingotto = data.pairs.find(
            (p) =>
              p.label.toLowerCase().includes("galan") &&
              p.label.toLowerCase().includes("chingotto"),
          );

          const defaultA = tapiaCoello ?? data.pairs[0];
          const defaultB =
            (augsLebron && augsLebron.pair_key !== defaultA.pair_key
              ? augsLebron
              : null) ??
            (galanChingotto && galanChingotto.pair_key !== defaultA.pair_key
              ? galanChingotto
              : null) ??
            data.pairs.find((p) => p.pair_key !== defaultA.pair_key) ??
            data.pairs[1];

          setSelectedPairAKey((prev) =>
            prev && data.pairs.some((p) => p.pair_key === prev) ? prev : defaultA.pair_key,
          );
          setSelectedPairBKey((prev) =>
            prev && data.pairs.some((p) => p.pair_key === prev) ? prev : defaultB.pair_key,
          );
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
    { value: "all", label: t.common.allCourts },
    { value: "indoor", label: t.common.indoor },
    { value: "outdoor", label: t.common.outdoor },
  ];

  return (
    <AppShell activeModule="tactical-dashboard">
      {/* Top Telemetry Filter Bar */}
      <header className="border-b border-hairline bg-canvas">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-5 sm:px-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              {t.tactical.moduleKicker}
            </p>
            <h1 className="mt-0.5 text-xl font-semibold leading-tight tracking-tight text-ink sm:text-2xl">
              {t.tactical.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-end gap-3.5">
            {/* Court Condition Segmented Control */}
            <fieldset>
              <legend className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                {t.common.courtCondition}
              </legend>
              <div className="mt-1 inline-flex max-w-full overflow-x-auto rounded-md border border-hairline bg-surface p-0.5">
                {courtOptions.map((option) => {
                  const active = courtFilter === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setCourtFilter(option.value)}
                      aria-pressed={active}
                      className={`min-h-[44px] rounded-xs px-3 text-xs font-medium transition-colors duration-150 ${
                        active
                          ? "bg-court font-semibold text-canvas hover:bg-court-bright active:bg-court-bright"
                          : "text-ink-muted hover:text-ink active:bg-surface-elevated"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Season Select */}
            <div className="min-w-[150px]">
              <label
                htmlFor="season-filter-select"
                className="block text-[11px] font-medium uppercase tracking-wider text-ink-muted"
              >
                {t.common.season}
              </label>
              <div className="mt-1">
                <TelemetrySelect
                  id="season-filter-select"
                  surface="card"
                  value={seasonFilter ?? "all"}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setSeasonFilter(raw === "all" ? null : Number(raw));
                  }}
                  className="font-mono text-xs tabular-nums"
                >
                  <option value="all">{t.common.allSeasons}</option>
                  <option value="2026">2026</option>
                  <option value="2025">2025</option>
                  <option value="2024">2024</option>
                </TelemetrySelect>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Precision Telemetry Workspace */}
      <div className="mx-auto max-w-[1440px] space-y-8 px-4 py-6 sm:px-8 sm:py-8">
        {/* Top Panel: Broadcast Featured Duel Scoreboard */}
        <HeadToHeadScoreboardCard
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

        {/* Middle 2-Column Panel: Top FIP Performers + Recent Matches / Standings */}
        <TacticalMiddleBento
          players={players}
          latestRankingDate={latestRankingDate}
          playersLoading={playersLoading}
          playersError={playersError}
          onRetryPlayers={() => setPlayersTick((t) => t + 1)}
          matches={matches}
          totalMatches={totalMatches}
          courtTypeFilter={courtFilter}
          seasonFilter={seasonFilter}
          matchesLoading={matchesLoading}
          matchesLoadingMore={matchesLoadingMore}
          matchesError={matchesError}
          onRetryMatches={() => setMatchesTick((t) => t + 1)}
          onLoadMoreMatches={handleLoadMoreMatches}
          onResetFilters={() => {
            setCourtFilter("all");
            setSeasonFilter(null);
          }}
        />

        {/* Bottom Panel: Bidirectional Tug-of-War Match Stats */}
        <HeadToHeadMatchStatsCard
          headToHead={headToHead}
          loading={h2hLoading}
        />
      </div>
    </AppShell>
  );
}
