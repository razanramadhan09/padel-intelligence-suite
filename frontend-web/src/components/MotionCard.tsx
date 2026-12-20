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
  immediate?: boolean;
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
  hover = false,
  immediate = false,
  children,
}: MotionCardProps) {
  const Component = MOTION_COMPONENTS[as];

  return (
    <Component
      id={id}
      role={role}
      aria-labelledby={ariaLabelledBy}
      initial={immediate ? false : { opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={{ duration: 0.28, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={
        hover
          ? { y: -2, transition: { duration: 0.16, ease: "easeOut" } }
          : undefined
      }
      className={
        hover
          ? `transition-[border-color] duration-150 hover:border-control ${className}`
          : className
      }
    >
      {children}
    </Component>
  );
}
