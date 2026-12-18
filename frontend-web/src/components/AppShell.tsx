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

  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);
  const navShellRef = useRef<HTMLDivElement | null>(null);

  const closeMenu = (restoreFocus = true) => {
    setMenuOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  };

  useEffect(() => {
    if (!menuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const firstLink = mobileMenuRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    firstLink?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
        return;
      }

      if (event.key === "Tab" && navShellRef.current) {
        const focusables = Array.from(
          navShellRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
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
  }, [menuOpen]);

  const statusDotClass =
    healthStatus === "connected"
      ? "bg-volt"
      : healthStatus === "offline"
        ? "bg-error"
        : "bg-ink-muted";

  const statusTextFull = health
    ? `${health.table_counts.players ?? 0} ${t.api.playersWord} · ${health.table_counts.matches ?? 0} ${t.api.matchesWord}`
    : healthStatus === "offline"
      ? t.api.unreachable
      : t.api.querying;

  const statusTextNavbar = health
    ? `${health.table_counts.players ?? 0} ${t.api.playersWord} · ${health.table_counts.matches ?? 0} ${t.api.matchesWord}`
    : healthStatus === "offline"
      ? t.api.offline
      : t.api.checking;

  const renderLanguageSwitch = (mobile: boolean) => (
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
              mobile ? "min-h-[44px] min-w-[44px]" : "h-8 w-9"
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

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:border focus:border-court-bright focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:text-ink"
      >
        {t.brand.skipToContent}
      </a>

      <div ref={navShellRef} className="sticky top-0 z-40">
        {/* Unified Top Navbar (Desktop Balanced & Clean Mobile Bar) */}
        <header className="relative z-40 border-b border-hairline bg-canvas pt-[env(safe-area-inset-top)]">
          <div className="mx-auto flex min-h-14 max-w-[1440px] items-center justify-between gap-4 px-4 py-2 sm:px-8 lg:min-h-16 lg:py-0 xl:grid xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            {/* Left Zone: Brand */}
            <Link
              href="/"
              translate="no"
              onClick={() => {
                if (menuOpen) closeMenu(false);
              }}
              className="min-w-0 shrink-0 py-1 xl:justify-self-start"
            >
              <p className="truncate text-sm font-semibold leading-snug tracking-tight text-ink">
                Padel Intelligence
              </p>
              <p className="truncate font-mono text-[11px] uppercase leading-tight tracking-wider text-ink-muted">
                {t.brand.subtitle}
              </p>
            </Link>

            {/* Center Zone (Desktop): Centered Horizontal Navigation */}
            <nav
              aria-label={t.nav.primaryNavAria}
              className="hidden items-center gap-0.5 lg:flex xl:gap-1 xl:justify-self-center"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isCurrent = item.id === activeModule;
                const label = navLabels[item.id];
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    aria-current={isCurrent ? "page" : undefined}
                    className={`relative inline-flex h-16 items-center gap-2 whitespace-nowrap px-2.5 text-sm transition-colors duration-150 xl:px-3.5 ${
                      isCurrent
                        ? "font-semibold text-ink"
                        : "font-medium text-ink-muted hover:text-ink"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isCurrent ? "text-court-bright" : "text-ink-muted"
                      }`}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                    {isCurrent && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-2.5 bottom-0 h-0.5 bg-court xl:inset-x-3.5"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Right Zone (Desktop): Compact API Status + Divider + Language Switch */}
            <div className="hidden shrink-0 items-center gap-3 lg:flex xl:justify-self-end">
              <div
                aria-live="polite"
                title={statusTextFull}
                className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-ink-muted"
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-full ${statusDotClass}`}
                />
                <span className="sr-only whitespace-nowrap xl:not-sr-only">
                  {statusTextNavbar}
                </span>
                {healthStatus === "offline" && (
                  <button
                    type="button"
                    onClick={onRetryHealth}
                    aria-label={t.api.retryAria}
                    className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-control px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface active:bg-surface-elevated"
                  >
                    <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden xl:inline">{t.api.retry}</span>
                  </button>
                )}
              </div>

              <span aria-hidden="true" className="h-4 w-px bg-hairline" />

              {renderLanguageSwitch(false)}
            </div>

            {/* Right Zone (Mobile): Clean Hamburger Toggle Only */}
            <div className="flex shrink-0 items-center lg:hidden">
              <button
                ref={triggerRef}
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-controls="mobile-nav-menu"
                aria-label={menuOpen ? t.nav.closeMenuAria : t.nav.menuButton}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-control bg-canvas text-ink transition-colors duration-150 hover:border-ink hover:bg-surface active:bg-surface-elevated"
              >
                {menuOpen ? (
                  <X className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Menu className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Full-Width Menu (seamless directly beneath header, zero gap) */}
        {menuOpen && (
          <>
            <button
              type="button"
              aria-label={t.nav.dismissOverlayAria}
              onClick={() => closeMenu(true)}
              className="fixed inset-x-0 bottom-0 top-14 z-30 bg-canvas/80 lg:hidden"
            />
            <div
              ref={mobileMenuRef}
              id="mobile-nav-menu"
              role="dialog"
              aria-modal="true"
              aria-label={t.nav.navDialogAria}
              className="absolute inset-x-0 top-full z-40 max-h-[calc(100dvh-3.75rem)] overflow-y-auto overscroll-contain border-b border-hairline bg-canvas pb-[env(safe-area-inset-bottom)] lg:hidden"
            >
              <nav aria-label={t.nav.primaryNavAria}>
                <ul className="divide-y divide-hairline">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isCurrent = item.id === activeModule;
                    const label = navLabels[item.id];
                    return (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          aria-current={isCurrent ? "page" : undefined}
                          onClick={() => closeMenu(isCurrent)}
                          className={`flex min-h-[48px] items-center gap-3 border-l-2 px-4 py-3 text-sm transition-colors duration-150 active:bg-surface-elevated sm:px-8 ${
                            isCurrent
                              ? "border-l-court bg-surface/60 font-semibold text-ink"
                              : "border-l-transparent font-medium text-ink-muted hover:text-ink"
                          }`}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isCurrent ? "text-court-bright" : "text-ink-muted"
                            }`}
                            aria-hidden="true"
                          />
                          <span>{label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>

              {/* Language Switch inside Mobile Menu */}
              <div className="flex items-center justify-between gap-3 border-t border-hairline px-4 py-3 sm:px-8">
                <span className="text-xs font-medium text-ink-muted">
                  {lang === "id" ? "Bahasa" : "Language"}
                </span>
                {renderLanguageSwitch(true)}
              </div>

              {/* Compact API Status Footer */}
              <div
                aria-live="polite"
                className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline px-4 py-3 sm:px-8"
              >
                <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-ink-muted">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${statusDotClass}`}
                  />
                  <span>{statusTextFull}</span>
                </div>
                {healthStatus === "offline" && (
                  <button
                    type="button"
                    onClick={onRetryHealth}
                    aria-label={t.api.retryAria}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-control px-3 text-xs font-medium text-ink hover:border-ink hover:bg-surface active:bg-surface-elevated"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.api.retry}
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Main Workspace */}
      <main
        id="main-content"
        aria-hidden={menuOpen || undefined}
        className="min-w-0"
      >
        {children}
      </main>
    </div>
  );
}
