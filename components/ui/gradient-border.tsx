import * as React from "react";

import { cn } from "@/lib/utils";

type GradientBorderProps = React.ComponentProps<"div"> & {
  innerClassName?: string;
};

export function GradientBorder({ className, innerClassName, children, ...props }: GradientBorderProps) {
  return (
    <div
      {...props}
      className={cn("rounded-[inherit] border border-border bg-card", innerClassName, className)}
    >
      {children}
    </div>
  );
}
