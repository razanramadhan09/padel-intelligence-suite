"use client";

import { Fragment, useEffect, useMemo, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

interface WordRevealProps {
  text: string;
  as?: "h1" | "h2" | "h3" | "p";
  id?: string;
  className?: string;
  delay?: number;
}

export function WordReveal({
  text,
  as = "h2",
  id,
  className = "",
  delay = 0,
}: WordRevealProps) {
  const containerRef = useRef<HTMLHeadingElement & HTMLParagraphElement>(null);
  const words = useMemo(
    () => text.trim().split(/\s+/).filter(Boolean),
    [text],
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el || words.length === 0) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReducedMotion) return;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const wordNodes = el.querySelectorAll<HTMLElement>("[data-word-reveal]");
      if (wordNodes.length === 0) return;

      gsap.fromTo(
        wordNodes,
        { yPercent: 105, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.52,
          stagger: 0.045,
          delay,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: el,
            start: "top 92%",
            once: true,
          },
        },
      );
    }, el);

    return () => ctx.revert();
  }, [words, delay]);

  const Tag = as;

  return (
    <Tag ref={containerRef} id={id} aria-label={text} className={className}>
      {words.map((word, index) => (
        <Fragment key={`${word}-${index}`}>
          <span
            aria-hidden="true"
            className="inline-block overflow-hidden align-bottom"
          >
            <span data-word-reveal className="inline-block will-change-transform">
              {word}
            </span>
          </span>
          {index < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </Tag>
  );
}
