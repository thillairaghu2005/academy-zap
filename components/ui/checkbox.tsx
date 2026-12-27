"use client";

import * as React from "react";
import { m as motion, useReducedMotion } from "framer-motion";

import { cn } from "@/lib/utils";

export interface CheckboxProps
  extends Omit<React.ComponentProps<"input">, "type" | "onChange"> {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

/**
 * Accessible checkbox with smooth SVG path-draw confirmation and
 * prefers-reduced-motion support.
 */
function Checkbox({
  className,
  checked = false,
  onCheckedChange,
  disabled,
  id,
  ...props
}: CheckboxProps) {
  const reducedMotion = useReducedMotion() ?? false;

  return (
    <span className="relative inline-flex size-5 shrink-0 items-center justify-center">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onCheckedChange?.(event.target.checked)}
        className="peer absolute inset-0 z-10 m-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
        {...props}
      />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none flex size-4.5 items-center justify-center rounded-sm border transition-colors duration-150",
          "peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background",
          "peer-disabled:opacity-50",
          checked
            ? "border-primary bg-primary text-primary-foreground"
            : "border-input bg-card text-transparent hover:border-border-strong",
          className,
        )}
      >
        <svg viewBox="0 0 14 14" className="size-3.5" fill="none">
          {checked ? (
            <motion.path
              d="M3 7.2L5.8 10L11 4.2"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reducedMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            />
          ) : null}
        </svg>
      </span>
    </span>
  );
}

export { Checkbox };
