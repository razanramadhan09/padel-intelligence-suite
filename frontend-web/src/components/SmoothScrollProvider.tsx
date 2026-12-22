"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { MotionConfig } from "motion/react";

export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const coarsePointerQuery = window.matchMedia("(pointer: coarse)");

    let onTick: ((time: number) => void) | null = null;

    const teardownLenis = () => {
      if (onTick) {
        gsap.ticker.remove(onTick);
        onTick = null;
      }
      if (lenisRef.current) {
        lenisRef.current.off("scroll", ScrollTrigger.update);
        lenisRef.current.destroy();
        lenisRef.current = null;
      }
    };

    const syncLenis = () => {
      if (reducedMotionQuery.matches || coarsePointerQuery.matches) {
        teardownLenis();
        return;
      }
      if (lenisRef.current) return;

      const lenis = new Lenis({
        duration: 0.8,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.4,
      });

      lenisRef.current = lenis;
      lenis.on("scroll", ScrollTrigger.update);

      onTick = (time: number) => {
        lenis.raf(time * 1000);
      };
      gsap.ticker.add(onTick);
    };

    syncLenis();

    reducedMotionQuery.addEventListener("change", syncLenis);
    coarsePointerQuery.addEventListener("change", syncLenis);

    return () => {
      reducedMotionQuery.removeEventListener("change", syncLenis);
      coarsePointerQuery.removeEventListener("change", syncLenis);
      teardownLenis();
    };
  }, []);

  useEffect(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    } else if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
    const frameId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [pathname]);

  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
