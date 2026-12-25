import * as React from "react";
import { cn } from "@/lib/utils";

interface LastUpdatedProps extends React.HTMLAttributes<HTMLDivElement> {
  date: string | Date;
}

export function LastUpdated({ date, className, ...props }: LastUpdatedProps) {
  const formattedDate = new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

  return (
    <div className={cn("text-sm text-muted-foreground", className)} {...props}>
      <span>Last updated: <time dateTime={new Date(date).toISOString()}>{formattedDate}</time></span>
    </div>
  );
}
