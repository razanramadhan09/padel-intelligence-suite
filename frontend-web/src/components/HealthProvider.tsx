"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { fetchHealth } from "@/lib/api";
import type { HealthResponse } from "@/types/padel";

export type HealthStatus = "loading" | "connected" | "offline";

interface HealthContextValue {
  health: HealthResponse | null;
  healthStatus: HealthStatus;
  retryHealth: () => void;
}

const HealthContext = createContext<HealthContextValue | null>(null);

export function HealthProvider({ children }: { children: ReactNode }) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthStatus, setHealthStatus] = useState<HealthStatus>("loading");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setHealthStatus((prev) => (prev === "connected" ? prev : "loading"));

    fetchHealth(controller.signal)
      .then((data) => {
        setHealth(data);
        setHealthStatus(data.status === "ok" ? "connected" : "offline");
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setHealth(null);
        setHealthStatus("offline");
      });

    return () => controller.abort();
  }, [tick]);

  const retryHealth = useCallback(() => {
    setHealthStatus("loading");
    setTick((t) => t + 1);
  }, []);

  const value = useMemo(
    () => ({ health, healthStatus, retryHealth }),
    [health, healthStatus, retryHealth],
  );

  return (
    <HealthContext.Provider value={value}>{children}</HealthContext.Provider>
  );
}

export function useHealth(): HealthContextValue {
  const ctx = useContext(HealthContext);
  if (!ctx) {
    throw new Error("useHealth must be used inside <HealthProvider>");
  }
  return ctx;
}
