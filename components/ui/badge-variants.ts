import { cva } from "class-variance-authority";

/**
 * CVA variants for Badge — kept in a separate file so badge.tsx (component)
 * and badge-variants.ts (non-component) form two clean Fast-Refresh modules.
 * Import from here when you need the variants without importing the component
 * (e.g. to compute a className for a non-React context).
 */
export const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden whitespace-nowrap rounded-md border px-2 py-0.5 text-caption font-medium transition-colors [&>svg]:pointer-events-none [&>svg]:size-3 [&>svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "border-border bg-secondary text-foreground font-medium",
        secondary: "border-border bg-secondary text-secondary-foreground",
        destructive: "border-danger/25 bg-danger/10 text-danger-strong",
        outline: "border-border text-foreground",
        success: "border-success/25 bg-success/10 text-success-strong",
        warning: "border-warning/25 bg-warning/10 text-warning-strong",
        info: "border-info/25 bg-info/10 text-info-strong",
        accepted: "border-verdict-accepted/25 bg-verdict-accepted/10 text-success-strong font-semibold",
        "wrong-answer": "border-verdict-wrong-answer/25 bg-verdict-wrong-answer/10 text-danger-strong font-semibold",
        "time-limit-exceeded": "border-verdict-time-limit-exceeded/25 bg-verdict-time-limit-exceeded/10 text-warning-strong",
        "runtime-error": "border-verdict-runtime-error/25 bg-verdict-runtime-error/10 text-danger-strong",
        "compile-error": "border-border bg-secondary text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);
