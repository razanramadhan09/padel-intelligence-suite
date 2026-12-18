"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  GitCompare,
  Menu,
  RefreshCw,
  SlidersHorizontal,
  Video,
  X,
} from "lucide-react";
import { useHealth, type HealthStatus } from "@/components/HealthProvider";
import type { HealthResponse } from "@/types/padel";

export type ActiveModuleId =
  | "tactical-dashboard"
  | "racket-estimator"
  | "matchup-simulator"
  | "rally-analyzer";

interface AppShellProps {
  activeModule?: ActiveModuleId;
  health?: HealthResponse | null;
  healthStatus?: HealthStatus;
  onRetryHealth?: () => void;
  children: ReactNode;
}

interface NavItem {
  id: string;
  label: string;
  href?: string;
  available: boolean;
  icon: typeof Activity;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: "tactical-dashboard",
    label: "Tactical Dashboard",
    href: "/",
    available: true,
    icon: Activity,
  },
  {
    id: "racket-estimator",
    label: "Racket Estimator",
    href: "/racket-estimator",
    available: true,
    icon: SlidersHorizontal,
  },
  {
    id: "matchup-simulator",
    label: "Matchup Simulator",
    href: "/matchup-simulator",
    available: true,
    icon: GitCompare,
  },
  {
    id: "rally-analyzer",
    label: "Rally Analyzer",
    href: "/rally-analyzer",
    available: true,
    icon: Video,
  },
];

const FOCUSABLE_SELECTOR =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export function AppShell({
  activeModule = "tactical-dashboard",
  health: healthProp,
  healthStatus: healthStatusProp,
  onRetryHealth: onRetryHealthProp,
  children,
}: AppShellProps) {
  const sharedHealth = useHealth();
  const health = healthProp !== undefined ? healthProp : sharedHealth.health;
  const healthStatus = healthStatusProp ?? sharedHealth.healthStatus;
  const onRetryHealth = onRetryHealthProp ?? sharedHealth.retryHealth;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!drawerOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setDrawerOpen(false);
        triggerRef.current?.focus();
        return;
      }

      if (event.key === "Tab" && drawerRef.current) {
        const focusables = Array.from(
          drawerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [drawerOpen]);

  const closeDrawer = () => {
    setDrawerOpen(false);
    triggerRef.current?.focus();
  };

  const renderSidebarContent = (isMobile: boolean) => (
    <div className="flex min-h-full flex-col justify-between bg-canvas">
      <div>
        <div className="flex items-center justify-between border-b border-hairline px-4 py-4">
          <div>
            <p className="text-[13px] font-semibold tracking-tight text-ink">
              Padel Intelligence
            </p>
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              FIP Telemetry Suite
            </p>
          </div>
          {isMobile && (
            <button
              ref={closeBtnRef}
              type="button"
              onClick={closeDrawer}
              aria-label="Close navigation menu"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-control text-ink hover:bg-surface active:bg-surface-elevated"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <nav aria-label="Primary modules" className="px-2.5 py-4">
          <p className="px-2 pb-2 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
            Modules
          </p>
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isCurrent = item.id === activeModule;
              if (item.available && item.href) {
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      aria-current={isCurrent ? "page" : undefined}
                      onClick={() => {
                        if (isMobile) setDrawerOpen(false);
                      }}
                      className={`flex min-h-[44px] items-center gap-2.5 rounded-md border px-2.5 py-2 text-[13px] transition-colors duration-150 active:bg-surface-elevated ${
                        isCurrent
                          ? "border-court bg-surface font-semibold text-ink hover:bg-surface-elevated"
                          : "border-transparent bg-transparent font-medium text-ink-muted hover:border-hairline hover:bg-surface hover:text-ink"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isCurrent ? "text-court-bright" : "text-ink-muted"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              }

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md border border-transparent px-2.5 py-2 text-left text-[13px] text-ink-muted opacity-80"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className="h-4 w-4 shrink-0 text-ink-muted"
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                      Soon
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <div className="border-t border-hairline px-4 py-3.5">
        <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
          API Connection
        </p>
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                healthStatus === "connected"
                  ? "bg-volt"
                  : healthStatus === "offline"
                    ? "bg-error"
                    : "bg-ink-muted"
              }`}
            />
            <span className="text-[12px] font-medium text-ink">
              {healthStatus === "connected"
                ? "API Connected"
                : healthStatus === "offline"
                  ? "API Offline"
                  : "Checking API"}
            </span>
          </div>
          {healthStatus === "offline" && (
            <button
              type="button"
              onClick={onRetryHealth}
              aria-label="Retry API connection"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-control px-2.5 text-xs font-medium text-ink hover:border-ink hover:bg-surface active:bg-surface-elevated"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          )}
        </div>
        <p className="mt-1.5 font-mono text-[11px] tabular-nums text-ink-muted">
          {health
            ? `${health.table_counts.players ?? 0} players / ${health.table_counts.matches ?? 0} matches`
            : healthStatus === "offline"
              ? "FastAPI unreachable"
              : "Querying /health..."}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:border focus:border-court-bright focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:text-ink"
      >
        Skip to main content
      </a>

      {/* Mobile Header */}
      <header
        aria-hidden={drawerOpen || undefined}
        className="sticky top-0 z-30 flex items-center justify-between border-b border-hairline bg-canvas px-4 py-2.5 lg:hidden"
      >
        <div>
          <p className="text-[14px] font-semibold tracking-tight text-ink">
            Padel Intelligence
          </p>
          <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            Tactical Telemetry
          </p>
        </div>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-expanded={drawerOpen}
          aria-controls="mobile-nav-drawer"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-control bg-surface px-3 text-[13px] font-medium text-ink hover:border-ink hover:bg-surface-elevated active:bg-hairline"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
          Menu
        </button>
      </header>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div
          ref={drawerRef}
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-40 flex lg:hidden"
        >
          <div className="h-full w-[260px] max-w-[85vw] overflow-y-auto border-r border-hairline bg-canvas">
            {renderSidebarContent(true)}
          </div>
          <button
            type="button"
            aria-label="Dismiss navigation overlay"
            onClick={closeDrawer}
            className="flex-1 bg-canvas/80"
          />
        </div>
      )}

      <div aria-hidden={drawerOpen || undefined} className="flex min-h-screen">
        {/* Desktop Fixed 220px Sidebar */}
        <aside className="hidden w-[220px] shrink-0 overflow-y-auto border-r border-hairline lg:sticky lg:top-0 lg:block lg:h-screen">
          {renderSidebarContent(false)}
        </aside>

        {/* Main Workspace */}
        <main id="main-content" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
