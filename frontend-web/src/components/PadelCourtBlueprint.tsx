"use client";

import { useLanguage } from "@/components/LanguageProvider";

export function PadelCourtBlueprint() {
  const { lang } = useLanguage();

  const labels =
    lang === "id"
      ? {
          aria: "Pratinjau wireframe denah lapangan padel 2D standar 20 meter kali 10 meter",
          net: "NET",
          netZone: "ZONA NET (SERANG)",
          baseline: "BASELINE",
          leftGlass: "DINDING KACA · 0m",
          rightGlass: "DINDING KACA · 20m",
          legendNet: "Zona Net (±5,0m)",
          legendBaseline: "Zona Baseline (5,0m – 10,0m)",
          legendScale: "Skala FIP 20m × 10m",
        }
      : {
          aria: "Wireframe blueprint preview of a standard 20m by 10m 2D padel court",
          net: "NET",
          netZone: "NET ZONE (ATTACK)",
          baseline: "BASELINE",
          leftGlass: "BACK GLASS · 0m",
          rightGlass: "BACK GLASS · 20m",
          legendNet: "Net Zone (±5.0m)",
          legendBaseline: "Baseline Zone (5.0m – 10.0m)",
          legendScale: "FIP Scale 20m × 10m",
        };

  return (
    <figure className="flex w-full flex-col items-center">
      <div className="w-full rounded-md border border-hairline bg-canvas p-3 sm:p-5">
        <svg
          viewBox="0 0 560 288"
          role="img"
          aria-label={labels.aria}
          className="h-auto w-full"
        >
          {/* Outer subtle coordinate grid */}
          <defs>
            <pattern
              id="padel-blueprint-grid"
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="var(--border-hairline)"
                strokeWidth="0.6"
                strokeOpacity="0.45"
              />
            </pattern>
          </defs>

          {/* Court body: 480px x 240px = exact 20m x 10m (24px per meter) */}
          {/* Origin: x=40, y=22, width=480, height=240 */}
          <rect
            x="40"
            y="22"
            width="480"
            height="240"
            rx="3"
            fill="url(#padel-blueprint-grid)"
          />

          {/* Net Zone highlight (±5m around x=280 -> x=160..400, width=240) */}
          <rect
            x="160"
            y="22"
            width="240"
            height="240"
            fill="var(--accent-court)"
            fillOpacity="0.09"
          />

          {/* Net Zone boundary dashed markers at 5m from net (x=160 and x=400) */}
          <line
            x1="160"
            y1="22"
            x2="160"
            y2="262"
            stroke="var(--accent-court)"
            strokeWidth="1"
            strokeDasharray="4 4"
            strokeOpacity="0.55"
          />
          <line
            x1="400"
            y1="22"
            x2="400"
            y2="262"
            stroke="var(--accent-court)"
            strokeWidth="1"
            strokeDasharray="4 4"
            strokeOpacity="0.55"
          />

          {/* Regulation Service Lines (6.95m from net = 166.8px -> x=113.2 & x=446.8) */}
          <line
            x1="113"
            y1="22"
            x2="113"
            y2="262"
            stroke="var(--border-control)"
            strokeWidth="1.5"
          />
          <line
            x1="447"
            y1="22"
            x2="447"
            y2="262"
            stroke="var(--border-control)"
            strokeWidth="1.5"
          />

          {/* Center Service Line (between service lines at y=142) */}
          <line
            x1="113"
            y1="142"
            x2="447"
            y2="142"
            stroke="var(--border-control)"
            strokeWidth="1.5"
          />

          {/* Outer Glass Perimeter */}
          <rect
            x="40"
            y="22"
            width="480"
            height="240"
            rx="3"
            fill="none"
            stroke="var(--accent-court-bright)"
            strokeWidth="2"
          />

          {/* Side glass door accents */}
          <line
            x1="264"
            y1="22"
            x2="296"
            y2="22"
            stroke="var(--canvas)"
            strokeWidth="3"
          />
          <line
            x1="264"
            y1="262"
            x2="296"
            y2="262"
            stroke="var(--canvas)"
            strokeWidth="3"
          />

          {/* Center Net Line & Posts */}
          <line
            x1="280"
            y1="14"
            x2="280"
            y2="270"
            stroke="var(--accent-volt)"
            strokeWidth="2"
            strokeDasharray="5 3"
          />
          <circle cx="280" cy="18" r="3" fill="var(--accent-volt)" />
          <circle cx="280" cy="266" r="3" fill="var(--accent-volt)" />

          {/* Zone Labels */}
          <text
            x="76"
            y="146"
            textAnchor="middle"
            fill="var(--text-secondary)"
            fontSize="11"
            fontFamily="var(--font-jetbrains-mono)"
            letterSpacing="0.06em"
          >
            {labels.baseline}
          </text>
          <text
            x="484"
            y="146"
            textAnchor="middle"
            fill="var(--text-secondary)"
            fontSize="11"
            fontFamily="var(--font-jetbrains-mono)"
            letterSpacing="0.06em"
          >
            {labels.baseline}
          </text>
          <text
            x="220"
            y="50"
            textAnchor="middle"
            fill="var(--accent-court-bright)"
            fontSize="10.5"
            fontFamily="var(--font-jetbrains-mono)"
            letterSpacing="0.05em"
          >
            {labels.netZone}
          </text>
          <text
            x="340"
            y="50"
            textAnchor="middle"
            fill="var(--accent-court-bright)"
            fontSize="10.5"
            fontFamily="var(--font-jetbrains-mono)"
            letterSpacing="0.05em"
          >
            {labels.netZone}
          </text>

          {/* Bottom Meter Scale Ticks */}
          <text
            x="40"
            y="281"
            textAnchor="start"
            fill="var(--text-secondary)"
            fontSize="12"
            fontFamily="var(--font-jetbrains-mono)"
          >
            0m
          </text>
          <text
            x="160"
            y="281"
            textAnchor="middle"
            fill="var(--text-secondary)"
            fontSize="12"
            fontFamily="var(--font-jetbrains-mono)"
          >
            5m
          </text>
          <text
            x="280"
            y="281"
            textAnchor="middle"
            fill="var(--accent-volt)"
            fontSize="12"
            fontFamily="var(--font-jetbrains-mono)"
          >
            10m ({labels.net})
          </text>
          <text
            x="400"
            y="281"
            textAnchor="middle"
            fill="var(--text-secondary)"
            fontSize="12"
            fontFamily="var(--font-jetbrains-mono)"
          >
            15m
          </text>
          <text
            x="520"
            y="281"
            textAnchor="end"
            fill="var(--text-secondary)"
            fontSize="12"
            fontFamily="var(--font-jetbrains-mono)"
          >
            20m
          </text>

          {/* Right Height Dimension Label */}
          <text
            x="536"
            y="142"
            textAnchor="middle"
            fill="var(--text-secondary)"
            fontSize="12"
            fontFamily="var(--font-jetbrains-mono)"
            transform="rotate(90 536 142)"
          >
            10m
          </text>
        </svg>
      </div>

      <figcaption className="mt-3.5 flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 font-mono text-[0.6875rem] tracking-tight tabular-nums text-ink-muted">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm border border-court bg-court/20" aria-hidden="true" />
            {labels.legendNet}
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm border border-control bg-canvas" aria-hidden="true" />
            {labels.legendBaseline}
          </span>
        </div>
        <span className="whitespace-nowrap text-ink">{labels.legendScale}</span>
      </figcaption>
    </figure>
  );
}
