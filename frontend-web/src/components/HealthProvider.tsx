"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { fetchHealth } from "@/lib/api";
import type { HealthResponse } from "@/types/padel";

export type HealthStatus = "loading" | "waking" | "connected" | "offline";

const COLD_START_NOTICE_DELAY_MS = 3_000;
const OFFLINE_RECOVERY_INTERVAL_MS = 10_000;

interface HealthContextValue {
  health: HealthResponse | null;
  healthStatus: HealthStatus;
  connectedEpoch: number;
  retryHealth: () => void;
}

const HealthContext = createContext<HealthContextValue | null>(null);

export function HealthProvider({ children }: { children: ReactNode }) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthStatus, setHealthStatus] = useState<HealthStatus>("loading");
  const [connectedEpoch, setConnectedEpoch] = useState(0);
  const [tick, setTick] = useState(0);
  const wasOfflineRef = useRef(false);

  const markConnected = useCallback((data: HealthResponse) => {
    setHealth(data);
    setHealthStatus("connected");
    if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      setConnectedEpoch((epoch) => epoch + 1);
    }
  }, []);

  const markOffline = useCallback(() => {
    wasOfflineRef.current = true;
    setHealth(null);
    setHealthStatus("offline");
  }, []);

  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      markOffline();
      return;
    }

    const controller = new AbortController();
    setHealthStatus((prev) => (prev === "connected" ? prev : "loading"));

    const wakingTimer = setTimeout(() => {
      if (!controller.signal.aborted) {
        setHealthStatus((prev) => (prev === "loading" ? "waking" : prev));
      }
    }, COLD_START_NOTICE_DELAY_MS);

    fetchHealth(controller.signal)
      .then((data) => {
        clearTimeout(wakingTimer);
        if (controller.signal.aborted) return;
        if (data.status === "ok") {
          markConnected(data);
        } else {
          markOffline();
        }
      })
      .catch((err: unknown) => {
        clearTimeout(wakingTimer);
        if ((err as Error).name === "AbortError" || controller.signal.aborted) {
          return;
        }
        markOffline();
      });

    return () => {
      clearTimeout(wakingTimer);
      controller.abort();
    };
  }, [tick, markConnected, markOffline]);

  // Listen to browser online/offline transitions
  useEffect(() => {
    const handleOnline = () => {
      setTick((t) => t + 1);
    };
    const handleOffline = () => {
      markOffline();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [markOffline]);

  // Background auto-recovery probe every 10s while offline and tab is visible
  useEffect(() => {
    if (healthStatus !== "offline") return;

    let activeController: AbortController | null = null;
    const probe = () => {
      if (
        (typeof navigator !== "undefined" && navigator.onLine === false) ||
        (typeof document !== "undefined" && document.visibilityState !== "visible")
      ) {
        return;
      }
      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;

      fetchHealth(controller.signal, { retryOnColdStart: false })
        .then((data) => {
          if (controller.signal.aborted) return;
          if (data.status === "ok") {
            markConnected(data);
          }
        })
        .catch(() => {
          // Remain offline until next recovery tick.
        });
    };

    const intervalId = window.setInterval(probe, OFFLINE_RECOVERY_INTERVAL_MS);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        probe();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibility);
      activeController?.abort();
    };
  }, [healthStatus, markConnected]);

  const retryHealth = useCallback(() => {
    setHealthStatus("loading");
    setTick((t) => t + 1);
  }, []);

  const value = useMemo(
    () => ({ health, healthStatus, connectedEpoch, retryHealth }),
    [health, healthStatus, connectedEpoch, retryHealth],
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
