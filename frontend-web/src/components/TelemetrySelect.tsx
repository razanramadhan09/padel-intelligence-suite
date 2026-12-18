"use client";

import type { ReactNode, SelectHTMLAttributes } from "react";

interface TelemetrySelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  surface?: "canvas" | "card";
  children: ReactNode;
}

export function TelemetrySelect({
  surface = "canvas",
  className = "",
  children,
  ...props
}: TelemetrySelectProps) {
  const bgClass = surface === "card" ? "bg-surface" : "bg-canvas";

  return (
    <select
      {...props}
      className={`h-11 w-full min-w-0 truncate rounded-md border border-control ${bgClass} pl-3 pr-8 py-2 text-[13px] text-ink transition-colors duration-150 enabled:hover:border-ink disabled:opacity-60 ${className}`}
    >
      {children}
    </select>
  );
}
