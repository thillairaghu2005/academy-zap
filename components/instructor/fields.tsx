import * as React from "react";

/** Label wraps the control, so no ids to wire up. */
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-small font-medium">
      {label}
      {children}
    </label>
  );
}

export function NativeSelect({ className = "", ...props }: React.ComponentProps<"select">) {
  return (
    <select
      className={`h-11 w-full min-w-0 rounded-md border border-input bg-card px-3 text-body font-normal disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}

export function Checkbox({ label, ...props }: { label: string } & React.ComponentProps<"input">) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-small font-medium">
      <input type="checkbox" className="size-5 shrink-0 accent-primary" {...props} />
      {label}
    </label>
  );
}
