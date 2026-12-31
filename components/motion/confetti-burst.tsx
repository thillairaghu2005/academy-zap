"use client";

import * as React from "react";
import { m as motion, useReducedMotion } from "framer-motion";

interface Particle {
  x: number;
  y: number;
  rotate: number;
  accent: boolean;
}

const PARTICLES: Particle[] = [
  { x: -84, y: -64, rotate: -35, accent: true },
  { x: -52, y: -88, rotate: 24, accent: false },
  { x: -18, y: -96, rotate: -18, accent: true },
  { x: 22, y: -92, rotate: 30, accent: false },
  { x: 58, y: -82, rotate: -26, accent: true },
  { x: 88, y: -58, rotate: 42, accent: false },
  { x: -96, y: -20, rotate: 18, accent: false },
  { x: 96, y: -18, rotate: -24, accent: true },
  { x: -66, y: -42, rotate: 12, accent: false },
  { x: 66, y: -40, rotate: -14, accent: false },
];

/**
 * Restrained celebratory particle burst for Peak-End completion milestones
 * (course completion certificate, level-up). Zero external dependencies and
 * fully disabled when `prefers-reduced-motion` is enabled.
 */
export function ConfettiBurst({ active }: { active: boolean }) {
  const reducedMotion = useReducedMotion() ?? false;
  if (!active || reducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-12 flex justify-center overflow-visible"
    >
      {PARTICLES.map((p, index) => (
        <motion.span
          key={index}
          initial={{ opacity: 0, x: 0, y: 0, scale: 0.4, rotate: 0 }}
          animate={{
            opacity: [0, 1, 1, 0],
            x: p.x,
            y: p.y,
            scale: [0.5, 1, 0.85],
            rotate: p.rotate,
          }}
          transition={{
            duration: 0.85,
            delay: index * 0.02,
            ease: [0.22, 1, 0.36, 1],
          }}
          className={
            p.accent
              ? "absolute h-2 w-1 rounded-xs bg-primary"
              : "absolute h-1.5 w-1.5 rounded-xs bg-foreground/70"
          }
        />
      ))}
    </div>
  );
}
