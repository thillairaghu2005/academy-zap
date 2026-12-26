"use client";

import * as React from "react";
import { Check } from "lucide-react";

import { listCategories, listLearningPaths } from "@/lib/data/learning-paths";
import { Button } from "@/components/ui/button";
import { AUTH_MODE } from "@/lib/config";
import { COURSE_CATEGORIES } from "@/lib/contracts/content";
import { cn } from "@/lib/utils";

export interface EnterpriseFilterState {
  domain: string;
  learningPath: string;
  format: string;
  level: string;
  hasBadge: boolean;
  certificate: boolean;
  duration: string;
  price: string;
}

interface EnterpriseFilterRailProps {
  filters: EnterpriseFilterState;
  onFilterChange: (key: keyof EnterpriseFilterState, value: string | boolean) => void;
  onClearFilters: () => void;
  totalResults?: number;
  categoryCounts?: Record<string, number>;
}

type Option = { value: string; label: string; count?: number };

const FORMATS: Option[] = [
  { value: "all", label: "All formats" },
  { value: "digital", label: "Video course" },
  { value: "lab", label: "Hands-on lab" },
  { value: "project", label: "Guided project" },
  { value: "assessment", label: "Assessment" },
];

const IS_BACKEND = AUTH_MODE === "backend";

/** The API's course formats. */
export const BACKEND_FORMATS: Option[] = [
  { value: "all", label: "All formats" },
  { value: "video", label: "Video course" },
  { value: "interactive", label: "Interactive" },
  { value: "lab", label: "Hands-on lab" },
  { value: "project", label: "Guided project" },
  { value: "judge", label: "Coding practice" },
];

const LEVELS: Option[] = [
  { value: "all", label: "All levels" },
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

const DURATIONS: Option[] = [
  { value: "all", label: "Any duration" },
  { value: "under-2", label: "Under 2 hours" },
  { value: "2-to-5", label: "2 to 5 hours" },
  { value: "5-to-10", label: "5 to 10 hours" },
  { value: "over-10", label: "Over 10 hours" },
];

const PRICES: Option[] = [
  { value: "all", label: "Any price" },
  { value: "free", label: "Free" },
  { value: "paid", label: "Paid" },
];

export function EnterpriseFilterRail({
  filters,
  onFilterChange,
  onClearFilters,
  totalResults,
  categoryCounts = {},
}: EnterpriseFilterRailProps) {
  const paths = React.useMemo(() => listLearningPaths(false), []);
  const domains = React.useMemo(
    () => (IS_BACKEND ? COURSE_CATEGORIES : listCategories().filter((c) => c.active).map((c) => c.name)),
    [],
  );
  // A category from a link that is not in the list still shows as selected.
  const names =
    IS_BACKEND && filters.domain !== "all" && !domains.includes(filters.domain)
      ? [...domains, filters.domain]
      : domains;

  const toggle = IS_BACKEND
    ? ({ key: "certificate", label: "Awards a certificate" } as const)
    : ({ key: "hasBadge", label: "Awards a badge" } as const);

  const groups: { key: Exclude<keyof EnterpriseFilterState, "hasBadge" | "certificate">; title: string; options: Option[] }[] = [
    {
      key: "domain",
      title: "Domain",
      options: [
        { value: "all", label: "All domains", count: totalResults },
        ...names.map((name) => ({ value: name, label: name, count: categoryCounts[name] })),
      ],
    },
    {
      key: "learningPath",
      title: "Learning path",
      options: [
        { value: "all", label: "All learning paths" },
        ...paths.map((p) => ({ value: p.id, label: p.title.replace(" Path", "") })),
      ],
    },
    { key: "level", title: "Level", options: LEVELS },
    { key: "format", title: "Format", options: IS_BACKEND ? BACKEND_FORMATS : FORMATS },
    { key: "duration", title: "Duration", options: DURATIONS },
    { key: "price", title: "Price", options: PRICES },
  ];

  // The API cannot filter these.
  const shown = IS_BACKEND
    ? groups.filter((group) => group.key !== "learningPath" && group.key !== "duration")
    : groups;

  const isFiltered = filters[toggle.key] || groups.some((group) => filters[group.key] !== "all");

  return (
    <div className="flex flex-col gap-6">
      {isFiltered && (
        <Button variant="outline" onClick={onClearFilters}>
          Reset all
        </Button>
      )}

      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-foreground">
        <input
          type="checkbox"
          checked={filters[toggle.key]}
          onChange={(e) => onFilterChange(toggle.key, e.target.checked)}
          className="size-5 accent-primary"
        />
        {toggle.label}
      </label>

      {shown.map((group) => (
        <div key={group.key} role="group" aria-label={group.title}>
          <h3 className="mb-1 text-sm font-semibold text-foreground">{group.title}</h3>
          {group.options.map((option) => {
            const selected = filters[group.key] === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => onFilterChange(group.key, option.value)}
                className={cn(
                  "flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-3 text-left text-sm",
                  selected
                    ? "bg-card font-medium text-foreground"
                    : "text-muted-foreground hover:bg-card hover:text-foreground",
                )}
              >
                <span>{option.label}</span>
                <span className="flex shrink-0 items-center gap-2">
                  {typeof option.count === "number" && <span className="text-xs">{option.count}</span>}
                  {selected && <Check className="size-4" aria-hidden="true" />}
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
