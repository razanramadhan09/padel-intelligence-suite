"use client";

import "./globals.css";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="id">
      <body className="flex min-h-dvh items-center justify-center bg-canvas px-4 text-ink antialiased">
        <main className="w-full max-w-lg rounded-lg border border-error/60 bg-surface p-6 text-center sm:p-8">
          <h1 className="text-balance text-lg font-semibold tracking-tight text-ink sm:text-xl">
            Terjadi kendala tak terduga / Unexpected application error
          </h1>
          <p className="mx-auto mt-2 max-w-prose text-sm leading-relaxed text-ink-muted">
            Muat ulang aplikasi untuk melanjutkan. / Reload the application to
            continue.
          </p>
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-court px-4 text-xs font-semibold text-canvas transition-colors duration-150 hover:bg-court-bright active:bg-court-bright"
            >
              Muat Ulang / Reload
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
