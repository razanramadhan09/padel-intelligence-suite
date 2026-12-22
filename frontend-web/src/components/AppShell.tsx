"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  GitCompare,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  SlidersHorizontal,
  Video,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useHealth, type HealthStatus } from "@/components/HealthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import type { Language } from "@/lib/i18n";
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
  id: ActiveModuleId;
  href: string;
  icon: typeof Activity;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: "tactical-dashboard",
    href: "/",
    icon: Activity,
  },
  {
    id: "racket-estimator",
    href: "/racket-estimator",
    icon: SlidersHorizontal,
  },
  {
    id: "matchup-simulator",
    href: "/matchup-simulator",
    icon: GitCompare,
  },
  {
    id: "rally-analyzer",
    href: "/rally-analyzer",
    icon: Video,
  },
];

const LANG_OPTIONS: { value: Language; label: string }[] = [
  { value: "id", label: "ID" },
  { value: "en", label: "EN" },
];

const FOCUSABLE_SELECTOR =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

const SIDEBAR_COLLAPSED_KEY = "padel-sidebar-collapsed";

function PadelBrandMark() {
  return (
    <svg
      width={28}
      height={28}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="h-7 w-7 shrink-0"
    >
      <rect
        x="1.5"
        y="1.5"
        width="25"
        height="25"
        rx="5"
        fill="var(--canvas)"
        stroke="var(--border-control)"
        strokeWidth="1.5"
      />
      <line
        x1="14"
        y1="4"
        x2="14"
        y2="24"
        stroke="var(--accent-court)"
        strokeWidth="1.5"
      />
      <line
        x1="5"
        y1="14"
        x2="23"
        y2="14"
        stroke="var(--border-control)"
        strokeWidth="1"
        strokeDasharray="2 2"
      />
      <circle cx="9.5" cy="9.5" r="2.25" fill="var(--accent-volt)" />
      <circle cx="18.5" cy="18.5" r="2.25" fill="var(--accent-court-bright)" />
    </svg>
  );
}

export function AppShell({
  activeModule = "tactical-dashboard",
  health: healthProp,
  healthStatus: healthStatusProp,
  onRetryHealth: onRetryHealthProp,
  children,
}: AppShellProps) {
  const sharedHealth = useHealth();
  const { lang, setLang, t } = useLanguage();
  const health = healthProp !== undefined ? healthProp : sharedHealth.health;
  const healthStatus = healthStatusProp ?? sharedHealth.healthStatus;
  const onRetryHealth = onRetryHealthProp ?? sharedHealth.retryHealth;

  const navLabels: Record<ActiveModuleId, string> = {
    "tactical-dashboard": t.nav.tacticalDashboard,
    "racket-estimator": t.nav.racketEstimator,
    "matchup-simulator": t.nav.matchupSimulator,
    "rally-analyzer": t.nav.rallyAnalyzer,
  };

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1") {
        setSidebarCollapsed(true);
      }
    } catch {
      // Ignore storage read errors
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key === SIDEBAR_COLLAPSED_KEY) {
        setSidebarCollapsed(event.newValue === "1");
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  const closeDrawer = (restoreFocus = true) => {
    setDrawerOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    }
  };

  useEffect(() => {
    if (!drawerOpen) return;

    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDrawer(true);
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
      document.body.style.paddingRight = previousPaddingRight;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [drawerOpen]);

  const statusDotClass =
    healthStatus === "connected"
      ? "bg-volt"
      : healthStatus === "offline"
        ? "bg-error"
        : healthStatus === "waking"
          ? "bg-court-bright"
          : "bg-ink-muted";

  const statusLabel =
    healthStatus === "connected"
      ? t.api.connected
      : healthStatus === "offline"
        ? t.api.offline
        : healthStatus === "waking"
          ? t.api.waking
          : t.api.checking;

  const statusCounts = health
    ? `${health.table_counts.players ?? 0} ${t.api.playersWord} · ${health.table_counts.matches ?? 0} ${t.api.matchesWord}`
    : healthStatus === "offline"
      ? t.api.unreachable
      : healthStatus === "waking"
        ? t.api.wakingHint
        : t.api.querying;

  const renderLanguageSwitch = (touchTarget: boolean) => (
    <div
      role="group"
      aria-label={t.brand.languageLabel}
      className="inline-flex shrink-0 rounded-md border border-control bg-canvas p-0.5 font-mono text-xs"
    >
      {LANG_OPTIONS.map((opt) => {
        const active = lang === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setLang(opt.value)}
            aria-pressed={active}
            className={`rounded-sm text-center font-medium transition-colors duration-150 ${
              touchTarget ? "min-h-[44px] min-w-[44px]" : "h-8 w-10"
            } ${
              active
                ? "bg-court font-semibold text-canvas hover:bg-court-bright active:bg-court-bright"
                : "text-ink-muted hover:text-ink active:bg-surface-elevated"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );

  const renderSidebarBody = (isMobile: boolean) => {
    const isCollapsed = !isMobile && sidebarCollapsed;

    return (
      <div className="flex min-h-full flex-col justify-between bg-surface">
        {/* Zone 1: Brand Header */}
        <div>
          <div
            className={`border-b border-hairline ${
              isCollapsed
                ? "flex flex-col items-center gap-2.5 px-2 py-4"
                : isMobile
                  ? "flex items-center justify-between gap-3 px-4 py-4"
                  : "flex items-center justify-between gap-2 px-4 py-4"
            }`}
          >
            <Link
              href="/"
              translate="no"
              aria-label="Padel Intelligence"
              title={isCollapsed ? "Padel Intelligence" : undefined}
              onClick={() => {
                if (isMobile) closeDrawer(false);
              }}
              className={`flex min-h-[44px] items-center ${
                isCollapsed
                  ? "min-w-[44px] justify-center"
                  : "min-w-0 flex-1 gap-3"
              }`}
            >
              <PadelBrandMark />
              {!isCollapsed && (
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold leading-snug tracking-tight text-ink">
                    Padel Intelligence
                  </p>
                  <p className="truncate font-mono text-[0.6875rem] uppercase leading-tight tracking-wider text-ink-muted">
                    {t.brand.subtitle}
                  </p>
                </div>
              )}
            </Link>

            {isMobile ? (
              <button
                ref={closeBtnRef}
                type="button"
                onClick={() => closeDrawer(true)}
                aria-label={t.nav.closeMenuAria}
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-md border border-control bg-canvas text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={toggleSidebarCollapsed}
                aria-expanded={!isCollapsed}
                aria-label={
                  isCollapsed
                    ? t.nav.expandSidebarAria
                    : t.nav.collapseSidebarAria
                }
                title={
                  isCollapsed
                    ? t.nav.expandSidebarAria
                    : t.nav.collapseSidebarAria
                }
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-control bg-canvas text-ink-muted transition-colors duration-150 hover:border-ink hover:bg-surface-elevated hover:text-ink active:bg-hairline"
              >
                {isCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}
          </div>

          {/* Zone 2: Primary Navigation */}
          <nav
            aria-label={t.nav.primaryNavAria}
            className={isCollapsed ? "px-2 py-4" : "px-3 py-4"}
          >
            <ul className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isCurrent = item.id === activeModule;
                const label = navLabels[item.id];
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      aria-current={isCurrent ? "page" : undefined}
                      aria-label={isCollapsed ? label : undefined}
                      title={isCollapsed ? label : undefined}
                      onClick={() => {
                        if (isMobile) closeDrawer(isCurrent);
                      }}
                      className={`flex min-h-[44px] items-center rounded-md border-l-2 py-2.5 text-sm transition-colors duration-150 ${
                        isCollapsed
                          ? "justify-center px-0"
                          : "gap-3 px-3"
                      } ${
                        isCurrent
                          ? "border-l-court bg-canvas/80 font-semibold text-ink"
                          : "border-l-transparent font-medium text-ink-muted hover:bg-surface-elevated/60 hover:text-ink active:bg-surface-elevated"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isCurrent ? "text-court-bright" : "text-ink-muted"
                        }`}
                        aria-hidden="true"
                      />
                      {!isCollapsed && (
                        <span className="truncate">{label}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        {/* Zone 3: Telemetry Footer */}
        <div
          className={`border-t border-hairline ${
            isCollapsed ? "space-y-2.5 px-2 py-3.5" : "space-y-3 p-4"
          }`}
        >
          {isCollapsed ? (
            <>
              <button
                type="button"
                onClick={() => setLang(lang === "id" ? "en" : "id")}
                aria-label={t.brand.languageLabel}
                title={`${t.brand.languageHeading}: ${lang.toUpperCase()}`}
                className="flex h-9 w-full items-center justify-center rounded-md border border-control bg-canvas font-mono text-xs font-semibold text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
              >
                {lang.toUpperCase()}
              </button>

              {healthStatus === "offline" ? (
                <button
                  type="button"
                  onClick={onRetryHealth}
                  aria-label={`${statusLabel} — ${t.api.retryAria}`}
                  title={`${statusLabel} · ${t.api.retry}`}
                  className="flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-control bg-canvas text-error transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${statusDotClass}`}
                  />
                  <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              ) : (
                <div
                  aria-live="polite"
                  title={`${statusLabel} · ${statusCounts}`}
                  className="flex h-9 w-full items-center justify-center rounded-md border border-hairline bg-canvas"
                >
                  <span
                    aria-hidden="true"
                    className={`h-2.5 w-2.5 rounded-full ${statusDotClass}`}
                  />
                  <span className="sr-only">
                    {statusLabel}. {statusCounts}
                  </span>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[0.6875rem] font-medium uppercase tracking-wider text-ink-muted">
                  {t.brand.languageHeading}
                </span>
                {renderLanguageSwitch(isMobile)}
              </div>

              <div
                aria-live="polite"
                className="rounded-md border border-hairline bg-canvas p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 shrink-0 rounded-full ${statusDotClass}`}
                    />
                    <span className="truncate text-xs font-medium text-ink">
                      {statusLabel}
                    </span>
                  </div>
                  {healthStatus === "offline" && (
                    <button
                      type="button"
                      onClick={onRetryHealth}
                      aria-label={t.api.retryAria}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-control px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface active:bg-surface-elevated lg:min-h-[36px]"
                    >
                      <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.api.retry}</span>
                    </button>
                  )}
                </div>
                <p className="mt-1.5 truncate font-mono text-[0.6875rem] tracking-tight tabular-nums text-ink-muted">
                  {statusCounts}
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:border focus:border-court-bright focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:text-ink"
      >
        {t.brand.skipToContent}
      </a>

      {/* Mobile & Tablet Sticky Top Bar (< 1024px) */}
      <header
        aria-hidden={drawerOpen || undefined}
        className="sticky top-0 z-30 border-b border-hairline bg-canvas/95 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] lg:hidden"
      >
        <div className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-1 sm:px-6">
          <Link
            href="/"
            translate="no"
            className="inline-flex min-h-[44px] min-w-0 items-center gap-2.5"
          >
            <PadelBrandMark />
            <span className="truncate text-sm font-semibold tracking-tight text-ink">
              Padel Intelligence
            </span>
          </Link>

          <button
            ref={triggerRef}
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-expanded={drawerOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={t.nav.menuButton}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-md border border-control bg-surface text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile & Tablet Floating Navigation Panel (Right-Aligned) */}
      <AnimatePresence>
        {drawerOpen && (
          <div
            ref={drawerRef}
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={t.nav.navDialogAria}
            className="fixed inset-0 z-40 flex items-stretch justify-end p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] lg:hidden"
          >
            <motion.button
              type="button"
              aria-label={t.nav.dismissOverlayAria}
              onClick={() => closeDrawer(true)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-canvas/75"
            />
            <motion.div
              initial={{ opacity: 0, x: 24, scale: 0.98 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 h-full w-[284px] max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain rounded-xl border border-control bg-surface"
            >
              {renderSidebarBody(true)}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Desktop Expanding Sidebar (lg:w-64 <-> lg:w-[72px]) + Main Workspace */}
      <div
        aria-hidden={drawerOpen || undefined}
        className="flex w-full flex-1 lg:min-h-dvh"
      >
        <aside
          data-lenis-prevent
          className={`hidden lg:sticky lg:top-0 lg:block lg:h-dvh lg:shrink-0 lg:overflow-y-auto lg:overscroll-contain lg:border-r lg:border-hairline lg:transition-[width] lg:duration-200 ${
            sidebarCollapsed ? "lg:w-[72px]" : "lg:w-64"
          }`}
        >
          {renderSidebarBody(false)}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <main
            id="main-content"
            className="min-w-0 flex-1 scroll-mt-16 overflow-x-hidden"
          >
            {healthStatus === "waking" && (
              <div
                role="status"
                aria-live="polite"
                className="border-b border-hairline bg-surface px-4 py-2.5 sm:px-6 lg:px-8"
              >
                <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full bg-court-bright"
                  />
                  <span className="font-medium text-ink">{t.api.waking}</span>
                  <span className="text-ink-muted">{t.api.wakingHint}</span>
                </div>
              </div>
            )}
            {children}
          </main>

          <footer className="mt-auto border-t border-hairline bg-canvas px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-ink-muted">
              <span translate="no" className="font-medium text-ink">
                Padel Intelligence Suite
              </span>
              <span>{t.brand.footerNote}</span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
