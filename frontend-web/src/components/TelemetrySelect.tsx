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
  const bgClass = surface === "card" ? "bg-[#121215]" : "bg-[#09090B]";

  return (
    <select
      {...props}
      className={`h-11 w-full min-w-0 truncate rounded-md border border-[#71717A] ${bgClass} pl-3 pr-8 py-2 text-[13px] text-[#FAFAFA] transition-colors duration-150 hover:border-[#FAFAFA] disabled:opacity-60 ${className}`}
    >
      {children}
    </select>
  );
}
