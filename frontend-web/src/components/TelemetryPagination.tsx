"use client";

import { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

type PaginationItem = number | "ellipsis";

function buildPaginationItems(currentPage: number, totalPages: number): PaginationItem[] {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  if (currentPage <= 3) {
    return [1, 2, 3, "ellipsis", totalPages];
  }
  if (currentPage >= totalPages - 2) {
    return [1, "ellipsis", totalPages - 2, totalPages - 1, totalPages];
  }
  return [1, "ellipsis", currentPage - 1, currentPage, currentPage + 1, "ellipsis", totalPages];
}

interface TelemetryPaginationProps {
  page: number;
  totalPages: number;
  loading?: boolean;
  onChangePage: (page: number) => void;
  ariaLabel: string;
  prevLabel: string;
  nextLabel: string;
  pageIndicatorText: string;
}

export function TelemetryPagination({
  page,
  totalPages,
  loading = false,
  onChangePage,
  ariaLabel,
  prevLabel,
  nextLabel,
  pageIndicatorText,
}: TelemetryPaginationProps) {
  const items = useMemo(
    () => buildPaginationItems(page, totalPages),
    [page, totalPages],
  );

  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label={ariaLabel}
      className="mt-auto flex items-center justify-center border-t border-hairline bg-canvas/35 px-4 py-3 sm:px-5"
    >
      <div className="flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-center">
        <button
          type="button"
          onClick={() => onChangePage(Math.max(1, page - 1))}
          disabled={page <= 1 || loading}
          aria-label={prevLabel}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-control bg-canvas text-ink-muted transition-colors duration-150 enabled:hover:border-ink enabled:hover:bg-surface-elevated enabled:hover:text-ink enabled:active:bg-hairline disabled:cursor-not-allowed disabled:opacity-65 sm:h-9 sm:min-h-[36px] sm:min-w-[36px]"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <span className="font-mono text-xs tracking-tight tabular-nums text-ink-muted sm:hidden">
          {pageIndicatorText}
        </span>

        <div className="hidden items-center gap-1.5 sm:flex">
          {items.map((item, idx) =>
            item === "ellipsis" ? (
              <span
                key={`ellipsis-${idx}`}
                aria-hidden="true"
                className="inline-flex h-9 w-6 items-center justify-center font-mono text-xs text-ink-muted"
              >
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onChangePage(item)}
                disabled={loading}
                aria-current={item === page ? "page" : undefined}
                className={`inline-flex h-9 min-w-[36px] items-center justify-center rounded-md border px-2.5 font-mono text-xs tracking-tight tabular-nums transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
                  item === page
                    ? "border-court bg-court font-semibold text-canvas enabled:hover:border-court-bright enabled:hover:bg-court-bright enabled:active:bg-court-bright"
                    : "border-control bg-canvas font-medium text-ink-muted enabled:hover:border-ink enabled:hover:bg-surface-elevated enabled:hover:text-ink enabled:active:bg-hairline"
                }`}
              >
                {item}
              </button>
            ),
          )}
        </div>

        <button
          type="button"
          onClick={() => onChangePage(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages || loading}
          aria-label={nextLabel}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-control bg-canvas text-ink-muted transition-colors duration-150 enabled:hover:border-ink enabled:hover:bg-surface-elevated enabled:hover:text-ink enabled:active:bg-hairline disabled:cursor-not-allowed disabled:opacity-65 sm:h-9 sm:min-h-[36px] sm:min-w-[36px]"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
