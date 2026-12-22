"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw, X } from "lucide-react";
import { motion } from "motion/react";
import { AppShell } from "@/components/AppShell";
import {
  HeadToHeadMatchStatsCard,
  HeadToHeadScoreboardCard,
} from "@/components/HeadToHeadSection";
import { useHealth } from "@/components/HealthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  TacticalMiddleBento,
  type RightTab,
} from "@/components/TacticalMiddleBento";
import { WordReveal } from "@/components/WordReveal";
import {
  fetchHeadToHead,
  fetchMatches,
  fetchPairs,
  fetchPlayers,
} from "@/lib/api";
import { translateCourtFilter } from "@/lib/i18n";
import type {
  CourtType,
  CourtTypeFilter,
  HeadToHeadResponse,
  MatchRecord,
  PairOption,
  PlayerSummary,
} from "@/types/padel";

const MATCHES_PAGE_SIZE = 5;
const TACTICAL_STORAGE_KEY = "padel-tactical-state-v1";

interface SavedTacticalState {
  courtFilter?: CourtTypeFilter;
  seasonFilter?: number | null;
  selectedPairAKey?: string;
  selectedPairBKey?: string;
}

function parseTacticalUrlParams(search: string) {
  const params = new URLSearchParams(search);
  const rawCourt = params.get("court");
  const court: CourtTypeFilter | undefined =
    rawCourt === "all" || rawCourt === "indoor" || rawCourt === "outdoor"
      ? rawCourt
      : undefined;

  const rawSeason = params.get("season");
  const parsedSeason = rawSeason ? Number(rawSeason) : NaN;
  const season: number | null | undefined =
    rawSeason === null
      ? undefined
      : parsedSeason === 2024 || parsedSeason === 2025 || parsedSeason === 2026
        ? parsedSeason
        : null;

  const rawTab = params.get("tab");
  const tab: RightTab | undefined =
    rawTab === "matches" || rawTab === "standings" || rawTab === "trajectory"
      ? rawTab
      : undefined;

  const rawPage = params.get("page");
  const parsedPage = rawPage ? Number(rawPage) : NaN;
  const page: number | undefined =
    Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : undefined;

  const hasAny =
    params.has("court") ||
    params.has("season") ||
    params.has("tab") ||
    params.has("page");

  return { court, season, tab, page, hasAny };
}

export function TacticalDashboard() {
  const { lang, t } = useLanguage();
  const { connectedEpoch } = useHealth();
  const [courtFilter, setCourtFilter] = useState<CourtTypeFilter>("all");
  const [seasonFilter, setSeasonFilter] = useState<number | null>(null);
  const [rightTab, setRightTab] = useState<RightTab>("matches");
  const [hydrated, setHydrated] = useState(false);
  const fromPopstateRef = useRef(false);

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
  const [matchesPage, setMatchesPage] = useState(1);
  const [matchesLoading, setMatchesLoading] = useState(true);
  const [matchesError, setMatchesError] = useState<string | null>(null);
  const [matchesTick, setMatchesTick] = useState(0);

  // Auto-reload any failed dataset once API health recovers from offline
  useEffect(() => {
    if (connectedEpoch === 0) return;
    if (playersError) setPlayersTick((n) => n + 1);
    if (h2hError) setH2hTick((n) => n + 1);
    if (matchesError) setMatchesTick((n) => n + 1);
  }, [connectedEpoch]); // eslint-disable-line react-hooks/exhaustive-deps

  // Restore saved filters from sessionStorage, with URL searchParams taking priority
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
    }

    const urlState = parseTacticalUrlParams(window.location.search);
    if (urlState.hasAny) {
      if (urlState.court !== undefined) setCourtFilter(urlState.court);
      if (urlState.season !== undefined) setSeasonFilter(urlState.season);
      if (urlState.tab !== undefined) setRightTab(urlState.tab);
      if (urlState.page !== undefined) setMatchesPage(urlState.page);
    }

    setHydrated(true);
  }, []);

  // Support browser Back/Forward navigation across filter, tab, and pagination state
  useEffect(() => {
    const handlePopState = () => {
      const urlState = parseTacticalUrlParams(window.location.search);
      fromPopstateRef.current = true;
      setCourtFilter(urlState.court ?? "all");
      setSeasonFilter(urlState.season ?? null);
      setRightTab(urlState.tab ?? "matches");
      setMatchesPage(urlState.page ?? 1);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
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

  useEffect(() => {
    if (!hydrated) return;
    if (fromPopstateRef.current) {
      fromPopstateRef.current = false;
      return;
    }

    const params = new URLSearchParams();
    if (courtFilter !== "all") params.set("court", courtFilter);
    if (seasonFilter !== null) params.set("season", String(seasonFilter));
    if (rightTab !== "matches") params.set("tab", rightTab);
    if (matchesPage > 1) params.set("page", String(matchesPage));

    const query = params.toString();
    const nextSearch = query ? `?${query}` : "";
    if (window.location.search !== nextSearch) {
      window.history.pushState(
        null,
        "",
        `${window.location.pathname}${nextSearch}${window.location.hash}`,
      );
    }
  }, [hydrated, courtFilter, seasonFilter, rightTab, matchesPage]);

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

  // 5. Filtered match history (5 per page)
  useEffect(() => {
    const controller = new AbortController();
    setMatchesLoading(true);
    setMatchesError(null);

    fetchMatches(
      {
        courtType: activeCourtParam,
        season: seasonFilter ?? undefined,
        limit: MATCHES_PAGE_SIZE,
        offset: (matchesPage - 1) * MATCHES_PAGE_SIZE,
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
  }, [activeCourtParam, seasonFilter, matchesPage, matchesTick]);

  const handleSwapPairs = () => {
    setSelectedPairAKey(selectedPairBKey);
    setSelectedPairBKey(selectedPairAKey);
  };

  const courtOptions: { value: CourtTypeFilter; label: string }[] = [
    { value: "all", label: t.common.allCourts },
    { value: "indoor", label: t.common.indoor },
    { value: "outdoor", label: t.common.outdoor },
  ];

  const seasonOptions: { value: number | null; label: string; isYear: boolean }[] = [
    { value: null, label: t.common.allSeasons, isYear: false },
    { value: 2026, label: "2026", isYear: true },
    { value: 2025, label: "2025", isYear: true },
    { value: 2024, label: "2024", isYear: true },
  ];

  return (
    <AppShell activeModule="tactical-dashboard">
      {/* Command Header & Filter Bar */}
      <header className="border-b border-hairline bg-canvas">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="min-w-0">
            <WordReveal
              as="h1"
              text={t.tactical.title}
              className="text-balance font-display text-2xl font-bold uppercase leading-tight tracking-wide text-ink sm:text-3xl"
            />
            <p className="mt-1 max-w-prose text-xs text-ink-muted sm:text-sm">
              {t.tactical.defaultPairMeta}
            </p>
          </div>

          <div className="flex flex-wrap items-start gap-3">
            {/* Court Condition Segmented Control */}
            <div className="min-w-0">
              <span
                id="court-filter-label"
                className="mb-1.5 block text-[0.6875rem] font-medium uppercase leading-none tracking-wider text-ink-muted"
              >
                {t.common.courtCondition}
              </span>
              <div
                role="group"
                aria-labelledby="court-filter-label"
                className="telemetry-scroll inline-flex h-11 max-w-full items-center gap-1 overflow-x-auto"
              >
                {courtOptions.map((option) => {
                  const active = courtFilter === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        setCourtFilter(option.value);
                        setMatchesPage(1);
                      }}
                      aria-pressed={active}
                      className={`relative inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3.5 text-xs transition-colors duration-150 ${
                        active
                          ? "font-semibold text-canvas"
                          : "font-medium text-ink-muted hover:text-ink"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="court-filter-pill"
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
                      <span className="relative z-10">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <span
              aria-hidden="true"
              className="mb-2.5 hidden h-6 w-px self-end bg-hairline sm:block"
            />

            {/* Season Sliding Filter Pills */}
            <div className="min-w-0">
              <span
                id="season-filter-label"
                className="mb-1.5 block text-[0.6875rem] font-medium uppercase leading-none tracking-wider text-ink-muted"
              >
                {t.common.season}
              </span>
              <div
                role="group"
                aria-labelledby="season-filter-label"
                className="telemetry-scroll inline-flex h-11 max-w-full items-center gap-1 overflow-x-auto"
              >
                {seasonOptions.map((option) => {
                  const active = seasonFilter === option.value;
                  return (
                    <button
                      key={option.value ?? "all"}
                      type="button"
                      onClick={() => {
                        setSeasonFilter(option.value);
                        setMatchesPage(1);
                      }}
                      aria-pressed={active}
                      className={`relative inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3 text-xs transition-colors duration-150 ${
                        option.isYear ? "font-mono tabular-nums" : ""
                      } ${
                        active
                          ? "font-semibold text-canvas"
                          : "font-medium text-ink-muted hover:text-ink"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="season-filter-pill"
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
                      <span className="relative z-10">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {(courtFilter !== "all" || seasonFilter !== null) && (
          <div className="border-t border-hairline/70 bg-surface/35">
            <div
              role="region"
              aria-label={t.tactical.activeFiltersLabel}
              className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2 px-4 py-2.5 sm:px-6 lg:px-8"
            >
              <span className="text-[0.6875rem] font-medium uppercase tracking-wider text-ink-muted">
                {t.tactical.activeFiltersLabel}:
              </span>

              {courtFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => {
                    setCourtFilter("all");
                    setMatchesPage(1);
                  }}
                  aria-label={t.tactical.removeFilterAria(
                    `${t.common.courtCondition} ${translateCourtFilter(courtFilter, lang)}`,
                  )}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-control bg-surface px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline sm:min-h-[36px]"
                >
                  <span className="text-ink-muted">{t.common.courtCondition}:</span>
                  <span>{translateCourtFilter(courtFilter, lang)}</span>
                  <X className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                </button>
              )}

              {seasonFilter !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setSeasonFilter(null);
                    setMatchesPage(1);
                  }}
                  aria-label={t.tactical.removeFilterAria(
                    `${t.common.season} ${seasonFilter}`,
                  )}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-control bg-surface px-2.5 font-mono text-xs font-medium tabular-nums text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline sm:min-h-[36px]"
                >
                  <span className="font-sans text-ink-muted">{t.common.season}:</span>
                  <span>{seasonFilter}</span>
                  <X className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setCourtFilter("all");
                  setSeasonFilter(null);
                  setMatchesPage(1);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-court bg-canvas px-3 text-xs font-medium text-ink transition-colors duration-150 hover:bg-surface-elevated active:bg-hairline sm:min-h-[36px]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.tactical.resetFilters}</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Precision Telemetry Workspace */}
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        {/* Top Panel: Broadcast Featured Duel Scoreboard */}
        <HeadToHeadScoreboardCard
          pairs={pairs}
          selectedPairAKey={selectedPairAKey}
          selectedPairBKey={selectedPairBKey}
          onSelectPairA={setSelectedPairAKey}
          onSelectPairB={setSelectedPairBKey}
          onSwapPairs={handleSwapPairs}
          courtTypeFilter={courtFilter}
          onResetCourtFilter={() => {
            setCourtFilter("all");
            setMatchesPage(1);
          }}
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
          matchesPage={matchesPage}
          matchesPageSize={MATCHES_PAGE_SIZE}
          courtTypeFilter={courtFilter}
          seasonFilter={seasonFilter}
          rightTab={rightTab}
          onChangeRightTab={setRightTab}
          matchesLoading={matchesLoading}
          matchesError={matchesError}
          onRetryMatches={() => setMatchesTick((t) => t + 1)}
          onChangeMatchesPage={setMatchesPage}
          onResetFilters={() => {
            setCourtFilter("all");
            setSeasonFilter(null);
            setMatchesPage(1);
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
