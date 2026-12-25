import { cn } from "@/lib/utils";

export interface FilterTab {
  value: string;
  label: string;
}

export interface FilterTabsProps {
  tabs: FilterTab[];
  value: string;
  onChange: (value: string) => void;
  label: string;
}

export function FilterTabs({ tabs, value, onChange, label }: FilterTabsProps) {
  return (
    <div
      className="flex max-w-full gap-6 overflow-x-auto border-b border-border"
      aria-label={label}
      role="group"
    >
      {tabs.map((tab) => {
        const active = value === tab.value;
        return (
          <button
            key={tab.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              "min-h-11 min-w-11 shrink-0 whitespace-nowrap border-b-2 text-[0.9375rem] font-medium transition-colors focus-visible:-outline-offset-2 motion-reduce:transition-none",
              active
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
