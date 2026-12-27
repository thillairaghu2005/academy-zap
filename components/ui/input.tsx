"use client";

import * as React from "react";
import { AnimatePresence, m as motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

export interface InputProps extends React.ComponentProps<"input"> {
  /** Optional clear callback — renders a dissolve-animated clear button when value is non-empty. */
  onClear?: () => void;
  clearLabel?: string;
}

function Input({
  className,
  type,
  onClear,
  clearLabel = "Clear input",
  value,
  ...props
}: InputProps) {
  const reducedMotion = useReducedMotion() ?? false;
  const hasValue = typeof value === "string" ? value.length > 0 : false;
  const inputNode = (
    <input
      type={type}
      value={value}
      data-slot="input"
      className={cn(
        "flex h-10 w-full min-w-0 rounded-lg border border-input bg-card px-3.5 py-2 text-small shadow-none transition-[border-color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/15 aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive/15 disabled:cursor-not-allowed disabled:opacity-50",
        onClear && "pr-9",
        className,
      )}
      {...props}
    />
  );

  if (!onClear) {
    return inputNode;
  }

  return (
    <div className="relative w-full">
      {inputNode}
      <AnimatePresence initial={false}>
        {hasValue ? (
          <motion.button
            type="button"
            onClick={onClear}
            aria-label={clearLabel}
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.14 }}
            className="absolute right-2.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-3.5" aria-hidden="true" />
          </motion.button>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export { Input };
