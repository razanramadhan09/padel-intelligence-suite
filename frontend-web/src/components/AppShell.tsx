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

  const renderLanguageSwitch = (compact: boolean) => (
    <div
      role="group"
      aria-label={t.brand.languageLabel}
      className="inline-flex shrink-0 rounded-md border border-hairline bg-surface p-0.5 font-mono text-xs"
    >
      {LANG_OPTIONS.map((opt) => {
        const active = lang === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setLang(opt.value)}
            aria-pressed={active}
            className={`rounded-xs text-center font-medium transition-colors duration-150 ${
              compact ? "min-h-[44px] min-w-[44px]" : "min-h-[36px] w-10"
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
            <p className="text-sm font-semibold leading-snug tracking-tight text-ink">
              Padel Intelligence
            </p>
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              {t.brand.subtitle}
            </p>
          </div>
          {isMobile && (
            <button
              ref={closeBtnRef}
              type="button"
              onClick={closeDrawer}
              aria-label={t.nav.closeMenuAria}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-control text-ink hover:bg-surface active:bg-surface-elevated"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <nav aria-label={t.nav.primaryNavAria} className="px-2.5 py-4">
          <p className="px-2 pb-2 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
            {t.nav.modulesLabel}
          </p>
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
                    onClick={() => {
                      if (isMobile) closeDrawer();
                    }}
                    className={`flex min-h-[44px] items-center gap-2.5 rounded-md border px-2.5 py-2 text-sm transition-colors duration-150 active:bg-surface-elevated ${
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
                    <span className="truncate">{label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2 border-t border-hairline px-4 py-3">
          <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
            {lang === "id" ? "Bahasa" : "Language"}
          </span>
          {renderLanguageSwitch(isMobile)}
        </div>

        <div aria-live="polite" className="border-t border-hairline px-4 py-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
            {t.api.sectionLabel}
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
              <span className="text-xs font-medium text-ink">
                {healthStatus === "connected"
                  ? t.api.connected
                  : healthStatus === "offline"
                    ? t.api.offline
                    : t.api.checking}
              </span>
            </div>
            {healthStatus === "offline" && (
              <button
                type="button"
                onClick={onRetryHealth}
                aria-label={t.api.retryAria}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-control px-2.5 text-xs font-medium text-ink hover:border-ink hover:bg-surface active:bg-surface-elevated"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                {t.api.retry}
              </button>
            )}
          </div>
          <p className="mt-1.5 font-mono text-[11px] tabular-nums text-ink-muted">
            {health
              ? `${health.table_counts.players ?? 0} ${t.api.playersWord} / ${health.table_counts.matches ?? 0} ${t.api.matchesWord}`
              : healthStatus === "offline"
                ? t.api.unreachable
                : t.api.querying}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:border focus:border-court-bright focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:text-ink"
      >
        {t.brand.skipToContent}
      </a>

      {/* Mobile Header */}
      <header
        aria-hidden={drawerOpen || undefined}
        className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-hairline bg-canvas px-4 py-2.5 lg:hidden"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-snug tracking-tight text-ink">
            Padel Intelligence
          </p>
          <p className="truncate font-mono text-[11px] uppercase tracking-wider text-ink-muted">
            {t.brand.mobileSubtitle}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {renderLanguageSwitch(true)}
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-expanded={drawerOpen}
            aria-controls="mobile-nav-drawer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-control bg-surface px-3 text-sm font-medium text-ink hover:border-ink hover:bg-surface-elevated active:bg-hairline"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
            {t.nav.menuButton}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div
          ref={drawerRef}
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label={t.nav.navDialogAria}
          className="fixed inset-0 z-40 flex lg:hidden"
        >
          <div className="h-full max-h-dvh w-[260px] max-w-[85vw] overflow-y-auto border-r border-hairline bg-canvas">
            {renderSidebarContent(true)}
          </div>
          <button
            type="button"
            aria-label={t.nav.dismissOverlayAria}
            onClick={closeDrawer}
            className="flex-1 bg-canvas/80"
          />
        </div>
      )}

      <div aria-hidden={drawerOpen || undefined} className="flex min-h-dvh">
        {/* Desktop Fixed 220px Sidebar */}
        <aside className="hidden w-[220px] shrink-0 overflow-y-auto border-r border-hairline lg:sticky lg:top-0 lg:block lg:h-dvh">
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
