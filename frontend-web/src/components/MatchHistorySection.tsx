"use client";

import type { CourtTypeFilter, MatchRecord } from "@/types/padel";

interface MatchHistorySectionProps {
  matches: MatchRecord[];
  totalMatches: number;
  courtTypeFilter: CourtTypeFilter;
  seasonFilter: number | null;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  onRetry: () => void;
  onLoadMore: () => void;
}

export function MatchHistorySection({
  matches,
  totalMatches,
  courtTypeFilter,
  seasonFilter,
  loading,
  loadingMore,
  error,
  onRetry,
  onLoadMore,
}: MatchHistorySectionProps) {
  const hasMore = matches.length < totalMatches;

  return (
    <section aria-labelledby="match-log-heading" className="bg-[#121215]">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#27272A] px-4 py-4 sm:px-5">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
            Tournament Ledger
          </p>
          <h2
            id="match-log-heading"
            className="mt-0.5 text-base font-semibold tracking-tight text-[#FAFAFA]"
          >
            Recorded Match Log (
            {courtTypeFilter === "all"
              ? "All Courts"
              : courtTypeFilter === "indoor"
                ? "Indoor"
                : "Outdoor"}
            {seasonFilter ? `, ${seasonFilter}` : ", All Seasons"})
          </h2>
        </div>
        <p className="font-mono text-xs tabular-nums text-[#A1A1AA]">
          Showing {matches.length} of {totalMatches}
        </p>
      </div>

      {loading ? (
        <div className="p-5">
          <p className="text-sm text-[#A1A1AA]">
            Loading match records for selected filters...
          </p>
        </div>
      ) : error ? (
        <div className="p-5">
          <p className="text-sm text-[#FAFAFA]">
            Failed to load match history: {error}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 min-h-[44px] rounded-md border border-[#71717A] bg-[#09090B] px-3.5 text-xs font-medium text-[#FAFAFA] hover:bg-[#18181B]"
          >
            Retry Match Log
          </button>
        </div>
      ) : matches.length === 0 ? (
        <div className="p-5">
          <p className="text-sm text-[#A1A1AA]">
            No matches match the current court condition and season filters.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Stacked Match Cards (< md) to avoid horizontal scroll */}
          <div className="divide-y divide-[#27272A] md:hidden">
            {matches.map((match) => {
              const pairA = `${match.team_a_left.short_name} / ${match.team_a_right.short_name}`;
              const pairB = `${match.team_b_left.short_name} / ${match.team_b_right.short_name}`;
              return (
                <article key={match.id} className="space-y-2 p-4">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#A1A1AA]">
                    <span>
                      {match.match_date} | {match.round_name}
                    </span>
                    <span className="uppercase">{match.court_type}</span>
                  </div>
                  <p className="text-xs font-medium text-[#A1A1AA]">
                    {match.tournament_name} ({match.tournament_category})
                  </p>
                  <div className="space-y-1 text-[13px]">
                    <p
                      className={
                        match.winner_team === "A"
                          ? "font-semibold text-[#A3E635]"
                          : "text-[#FAFAFA]"
                      }
                    >
                      {pairA} {match.winner_team === "A" ? "(W)" : ""}
                    </p>
                    <p
                      className={
                        match.winner_team === "B"
                          ? "font-semibold text-[#A3E635]"
                          : "text-[#FAFAFA]"
                      }
                    >
                      {pairB} {match.winner_team === "B" ? "(W)" : ""}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#27272A] pt-2 font-mono text-xs tabular-nums">
                    <span className="font-semibold text-[#FAFAFA]">{match.score}</span>
                    <span className="text-[#A1A1AA]">{match.duration_minutes} min</span>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop & Tablet Data Table (>= md) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#27272A] bg-[#09090B] text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                  <th scope="col" className="px-4 py-2.5">Date</th>
                  <th scope="col" className="px-4 py-2.5">Tournament</th>
                  <th scope="col" className="px-3 py-2.5">Round</th>
                  <th scope="col" className="px-3 py-2.5">Court</th>
                  <th scope="col" className="px-4 py-2.5">Pair A vs Pair B</th>
                  <th scope="col" className="px-4 py-2.5 text-right">Score</th>
                  <th scope="col" className="px-4 py-2.5 text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272A]">
                {matches.map((match) => {
                  const pairA = `${match.team_a_left.short_name} / ${match.team_a_right.short_name}`;
                  const pairB = `${match.team_b_left.short_name} / ${match.team_b_right.short_name}`;
                  return (
                    <tr
                      key={match.id}
                      className="transition-colors duration-150 hover:bg-[#18181B]"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-[#A1A1AA]">
                        {match.match_date}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-[#FAFAFA]">
                          {match.tournament_name}
                        </span>
                        <span className="ml-2 font-mono text-[11px] text-[#A1A1AA]">
                          {match.tournament_category}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-[#A1A1AA]">
                        {match.round_name}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span
                          className={`inline-block rounded-md border px-2 py-0.5 font-mono text-[11px] uppercase ${
                            match.court_type === "indoor"
                              ? "border-[#0284C7] text-[#38BDF8]"
                              : "border-[#52525B] text-[#A1A1AA]"
                          }`}
                        >
                          {match.court_type}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            match.winner_team === "A"
                              ? "font-semibold text-[#A3E635]"
                              : "text-[#FAFAFA]"
                          }
                        >
                          {pairA}
                        </span>
                        <span className="mx-2 text-[#A1A1AA]">vs</span>
                        <span
                          className={
                            match.winner_team === "B"
                              ? "font-semibold text-[#A3E635]"
                              : "text-[#FAFAFA]"
                          }
                        >
                          {pairB}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums text-[#FAFAFA]">
                        {match.score}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums text-[#A1A1AA]">
                        {match.duration_minutes}m
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {hasMore && (
            <div className="border-t border-[#27272A] px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={onLoadMore}
                disabled={loadingMore}
                className="min-h-[44px] rounded-md border border-[#71717A] bg-[#09090B] px-4 text-xs font-medium text-[#FAFAFA] hover:border-[#FAFAFA] hover:bg-[#18181B] disabled:opacity-60"
              >
                {loadingMore ? "Loading More Matches..." : "Load 12 More Matches"}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
