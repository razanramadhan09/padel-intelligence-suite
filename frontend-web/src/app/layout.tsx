import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { HealthProvider } from "@/components/HealthProvider";
import { LanguageProvider } from "@/components/LanguageProvider";
import { SmoothScrollProvider } from "@/components/SmoothScrollProvider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-barlow-condensed",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#222831",
  colorScheme: "dark",
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ??
      "https://padel-intelligence-suite.vercel.app",
  ),
  title: "Padel Intelligence Suite | Dasbor Taktis FIP",
  description:
    "Analitik taktis Premier Padel dan FIP: papan skor Head-to-Head, estimator raket, simulator duel, dan analisis reli 2D.",
  openGraph: {
    title: "Padel Intelligence Suite | Dasbor Taktis FIP",
    description:
      "Analitik taktis Premier Padel dan FIP: papan skor Head-to-Head, estimator raket, simulator duel, dan analisis reli 2D.",
    siteName: "Padel Intelligence Suite",
    type: "website",
    locale: "id_ID",
  },
  twitter: {
    card: "summary",
    title: "Padel Intelligence Suite | Dasbor Taktis FIP",
    description:
      "Analitik taktis Premier Padel dan FIP: papan skor Head-to-Head, estimator raket, simulator duel, dan analisis reli 2D.",
  },
};

const API_ORIGIN = (() => {
  const raw =
    process.env.NEXT_PUBLIC_API_URL ??
    "https://padel-intelligence-suite.onrender.com";
  try {
    return new URL(raw).origin;
  } catch {
    return "https://padel-intelligence-suite.onrender.com";
  }
})();

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${inter.variable} ${jetbrainsMono.variable} ${barlowCondensed.variable}`}
    >
      <head>
        <link rel="preconnect" href={API_ORIGIN} crossOrigin="anonymous" />
        <link rel="dns-prefetch" href={API_ORIGIN} />
      </head>
      <body className="font-sans antialiased bg-canvas text-ink min-h-dvh">
        <noscript>
          <div className="border-b border-hairline bg-surface px-4 py-3 text-center text-sm text-ink">
            JavaScript diperlukan untuk memuat data taktis, grafik, dan simulator Padel Intelligence Suite. / JavaScript is required to load live telemetry, charts, and simulators.
          </div>
        </noscript>
        <LanguageProvider>
          <HealthProvider>
            <SmoothScrollProvider>{children}</SmoothScrollProvider>
          </HealthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
