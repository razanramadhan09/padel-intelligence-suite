"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";

type MotionCardElement = "section" | "aside" | "div" | "article";

interface MotionCardProps {
  as?: MotionCardElement;
  id?: string;
  role?: string;
  ariaLabelledBy?: string;
  className?: string;
  delay?: number;
  hover?: boolean;
  children: ReactNode;
}

const MOTION_COMPONENTS = {
  section: motion.section,
  aside: motion.aside,
  div: motion.div,
  article: motion.article,
} as const;

export function MotionCard({
  as = "section",
  id,
  role,
  ariaLabelledBy,
  className = "",
  delay = 0,
  hover = true,
  children,
}: MotionCardProps) {
  const Component = MOTION_COMPONENTS[as];

  return (
    <Component
      id={id}
      role={role}
      aria-labelledby={ariaLabelledBy}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={{ duration: 0.36, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={
        hover
          ? { y: -2, transition: { duration: 0.18, ease: "easeOut" } }
          : undefined
      }
      className={`transition-[border-color] duration-150 ${
        hover ? "hover:border-control" : ""
      } ${className}`}
    >
      {children}
    </Component>
  );
}
