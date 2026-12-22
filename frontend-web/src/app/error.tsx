"use client";

import Link from "next/link";
import { AlertCircle, ArrowLeft, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useLanguage } from "@/components/LanguageProvider";

export default function RouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useLanguage();

  return (
    <AppShell activeModule="tactical-dashboard">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-center px-4 py-16 sm:px-6 lg:px-8">
        <section
          role="alert"
          className="w-full max-w-lg rounded-lg border border-error/60 bg-surface p-6 text-center sm:p-8"
        >
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-md border border-hairline bg-canvas">
            <AlertCircle
              className="h-5 w-5 text-error"
              aria-hidden="true"
            />
          </div>
          <h1 className="mt-4 text-balance text-lg font-semibold tracking-tight text-ink sm:text-xl">
            {t.errors.runtimeTitle}
          </h1>
          <p className="mx-auto mt-2 max-w-prose text-sm leading-relaxed text-ink-muted">
            {t.errors.runtimeBody}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-court px-4 text-xs font-semibold text-canvas transition-colors duration-150 hover:bg-court-bright active:bg-court-bright"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.errors.retryView}</span>
            </button>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-control bg-canvas px-4 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.errors.backToDashboard}</span>
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
