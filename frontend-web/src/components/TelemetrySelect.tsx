"use client";

import type { ReactNode, SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";

interface TelemetrySelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  surface?: "canvas" | "card";
  children: ReactNode;
}

export function TelemetrySelect({
  surface = "canvas",
  className = "",
  disabled,
  children,
  ...props
}: TelemetrySelectProps) {
  const bgClass = surface === "card" ? "bg-surface" : "bg-canvas";

  return (
    <div className="group relative w-full min-w-0">
      <select
        {...props}
        disabled={disabled}
        className={`min-h-[44px] w-full min-w-0 appearance-none truncate rounded-md border border-control ${bgClass} py-2 pl-3.5 pr-10 text-sm leading-snug text-ink transition-colors duration-150 enabled:hover:border-ink disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 transition-colors duration-150 ${
          disabled
            ? "text-ink-muted/50"
            : "text-ink-muted group-hover:text-ink group-focus-within:text-court-bright"
        }`}
      />
    </div>
  );
}
