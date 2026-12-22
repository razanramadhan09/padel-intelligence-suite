"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useLanguage } from "@/components/LanguageProvider";

export default function NotFound() {
  const { t } = useLanguage();

  return (
    <AppShell activeModule="tactical-dashboard">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-center px-4 py-16 sm:px-6 lg:px-8">
        <section className="w-full max-w-lg rounded-lg border border-hairline bg-surface p-6 text-center sm:p-8">
          <p className="font-display text-5xl font-bold leading-none tracking-tight tabular-nums text-court-bright sm:text-6xl">
            {t.errors.notFoundCode}
          </p>
          <h1 className="mt-3 text-balance text-lg font-semibold tracking-tight text-ink sm:text-xl">
            {t.errors.notFoundTitle}
          </h1>
          <p className="mx-auto mt-2 max-w-prose text-sm leading-relaxed text-ink-muted">
            {t.errors.notFoundBody}
          </p>
          <div className="mt-6 flex justify-center">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-court px-4 text-xs font-semibold text-canvas transition-colors duration-150 hover:bg-court-bright active:bg-court-bright"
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
