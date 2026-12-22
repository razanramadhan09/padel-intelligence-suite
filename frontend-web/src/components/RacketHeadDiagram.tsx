"use client";

import { useLanguage } from "@/components/LanguageProvider";
import { translateHeadShape } from "@/lib/i18n";
import type { HeadShape } from "@/types/padel";

interface RacketHeadDiagramProps {
  headShape: HeadShape;
}

export function RacketHeadDiagram({ headShape }: RacketHeadDiagramProps) {
  const { lang, t } = useLanguage();
  const shapeLabel = translateHeadShape(headShape, lang);
  const headPath =
    headShape === "Diamond"
      ? "M 66 12 C 92 12, 114 24, 112 52 C 110 78, 92 108, 74 126 L 58 126 C 40 108, 22 78, 20 52 C 18 24, 40 12, 66 12 Z"
      : headShape === "Teardrop"
        ? "M 66 14 C 96 14, 112 40, 108 72 C 104 98, 88 116, 74 126 L 58 126 C 44 116, 28 98, 24 72 C 20 40, 36 14, 66 14 Z"
        : "M 66 18 C 98 18, 114 42, 114 72 C 114 102, 95 124, 66 124 C 37 124, 18 102, 18 72 C 18 42, 34 18, 66 18 Z";

  const sweetSpot =
    headShape === "Diamond"
      ? { cx: 66, cy: 48, rx: 24, ry: 18 }
      : headShape === "Teardrop"
        ? { cx: 66, cy: 62, rx: 26, ry: 22 }
        : { cx: 66, cy: 72, rx: 32, ry: 28 };

  const balanceY =
    headShape === "Diamond" ? 56 : headShape === "Teardrop" ? 74 : 92;

  return (
    <figure className="mx-auto flex w-full flex-col items-center justify-center py-1">
      <svg
        width={132}
        height={184}
        viewBox="0 0 132 184"
        role="img"
        aria-label={t.racket.diagramAria(shapeLabel)}
        className="shrink-0"
      >
        {/* Subtle vertical centerline */}
        <line
          x1="66"
          y1="8"
          x2="66"
          y2="176"
          stroke="var(--border-hairline)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* Racket head outline */}
        <path
          d={headPath}
          fill="var(--surface)"
          stroke="var(--border-control)"
          strokeWidth="2"
        />

        {/* Throat bridge */}
        <path
          d="M 56 124 L 62 142 L 70 142 L 76 124"
          fill="none"
          stroke="var(--border-control)"
          strokeWidth="2"
        />

        {/* Handle */}
        <rect
          x="59"
          y="142"
          width="14"
          height="32"
          rx="2"
          fill="var(--surface-elevated)"
          stroke="var(--border-control)"
          strokeWidth="1.5"
        />

        {/* Sweet spot zone */}
        <ellipse
          cx={sweetSpot.cx}
          cy={sweetSpot.cy}
          rx={sweetSpot.rx}
          ry={sweetSpot.ry}
          fill="var(--accent-court)"
          fillOpacity="0.22"
          stroke="var(--accent-court-bright)"
          strokeWidth="1.5"
          strokeDasharray="4 2"
        />

        {/* Balance point horizontal marker */}
        <line
          x1="12"
          y1={balanceY}
          x2="120"
          y2={balanceY}
          stroke="var(--accent-volt)"
          strokeWidth="1.5"
        />
        <circle cx="66" cy={balanceY} r="3.5" fill="var(--accent-volt)" />
      </svg>
      <figcaption className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-mono text-[0.6875rem] uppercase tracking-wider text-ink-muted">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="h-2 w-2 shrink-0 rounded-sm bg-court-bright" aria-hidden="true" />
          {t.racket.diagramSweetSpot}
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="h-2 w-2 shrink-0 rounded-full bg-volt" aria-hidden="true" />
          {t.racket.diagramBalance}
        </span>
      </figcaption>
    </figure>
  );
}
