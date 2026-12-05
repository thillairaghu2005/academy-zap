import * as React from "react";

import { cn } from "@/lib/utils";

type AuroraBackdropProps = React.ComponentProps<"div">;

export function AuroraBackdrop({ className, children, ...props }: AuroraBackdropProps) {
  if (!children) return null;
  return (
    <div {...props} className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      {children}
    </div>
  );
}
