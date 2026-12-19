import type { Metadata } from "next";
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

export const metadata: Metadata = {
  title: "Padel Intelligence Suite | Dasbor Taktis FIP",
  description:
    "Analitik taktis Premier Padel dan FIP: papan skor Head-to-Head, tren peringkat, dan statistik pasangan.",
};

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
      <body className="font-sans antialiased bg-canvas text-ink min-h-dvh">
        <LanguageProvider>
          <HealthProvider>
            <SmoothScrollProvider>{children}</SmoothScrollProvider>
          </HealthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
