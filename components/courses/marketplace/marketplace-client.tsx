"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Filter, Search, X } from "lucide-react";

import {
  MARKETPLACE_COURSES,
} from "@/lib/fixtures/seed/marketplace";
import { listLearningPaths } from "@/lib/data/learning-paths";
import { listMyLearning, searchCatalog } from "@/lib/fixtures/services/content";
import type { CatalogQuery, CourseSort, CourseSummary } from "@/lib/contracts/content";
import { apiErrorMessage } from "@/lib/api/client";
import { AUTH_MODE } from "@/lib/config";
import { ErrorState } from "@/components/shared/error-state";
import { SkeletonCourseGrid } from "@/components/shared/skeletons";
import { useSession } from "@/components/providers/session-provider";
import { useCartQuery } from "@/components/commerce/cart-query";
import { CourseCard } from "@/components/courses/marketplace/course-card";
import { FilterChip } from "@/components/courses/filter-chip";
import {
  BACKEND_FORMATS,
  EnterpriseFilterRail,
  type EnterpriseFilterState,
} from "@/components/courses/marketplace/enterprise-filter-rail";
import {
  MarketplaceStateProvider,
  type MarketplaceState,
} from "@/components/courses/marketplace/hover-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const SORT_OPTIONS = [
  { value: "popular", label: "Most popular" },
  { value: "rating", label: "Highest rated" },
  { value: "newest", label: "Newest" },
  { value: "title-asc", label: "Title: A to Z" },
  { value: "duration-asc", label: "Duration: Shortest" },
  { value: "duration-desc", label: "Duration: Longest" },
  { value: "price-asc", label: "Price: Low to high" },
] as const;

type SortKey = (typeof SORT_OPTIONS)[number]["value"];
type LevelFilter = "all" | "beginner" | "intermediate" | "advanced";
type PriceFilter = "all" | "free" | "paid";

const COURSES_PER_PAGE = 12;

const IS_BACKEND = AUTH_MODE === "backend";
/** The only sorts the API can answer; the rest need data it does not have. */
const BACKEND_SORTS: Partial<Record<SortKey, CourseSort>> = {
  popular: "popular",
  newest: "newest",
  "duration-asc": "shortest",
};
const SORTS = IS_BACKEND ? SORT_OPTIONS.filter((s) => s.value in BACKEND_SORTS) : SORT_OPTIONS;
/** Menu and demo names for categories the studio spells differently. */
const CATEGORY_ALIASES: Record<string, string> = {
  "Cloud Computing": "Cloud & DevOps",
  "Software Development": "Programming",
};

function toCard(course: CourseSummary, progressPct: number | undefined) {
  return {
    id: course.id,
    title: course.title,
    description: course.subtitle,
    category: course.category,
    level: course.level,
    durationHours: course.estimated_hours,
    priceCents: course.price_cents,
    isFree: course.price_cents === 0,
    progressPercent: Math.min(progressPct ?? 0, 100) / 100,
  };
}

export function MarketplaceClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user } = useSession();
  const userId = user?.id ?? "";

  const [mobileFilterOpen, setMobileFilterOpen] = React.useState(false);

  const cartQuery = useCartQuery(userId);
  const learningQuery = useQuery({
    queryKey: ["my-learning", userId],
    queryFn: () => listMyLearning(userId),
    enabled: Boolean(userId),
  });

  /* Derived shared state ------------------------------------------------ */

  const cartProductIds = React.useMemo(
    () => new Set((cartQuery.data?.items ?? []).map((item) => item.product_id)),
    [cartQuery.data],
  );

  const progressPctByCourseId = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const item of learningQuery.data ?? []) {
      map.set(item.enrollment.course_id, item.enrollment.progress_pct);
    }
    return map;
  }, [learningQuery.data]);

  const courses = React.useMemo(() => {
    return MARKETPLACE_COURSES.map((course) => {
      const pct = progressPctByCourseId.get(course.id);
      if (pct === undefined) return course;
      return { ...course, progressPercent: Math.min(pct, 100) / 100 };
    });
  }, [progressPctByCourseId]);

  const marketplaceState = React.useMemo<MarketplaceState>(
    () => ({
      cartProductIds,
      enrolledCourseIds: new Set(progressPctByCourseId.keys()),
    }),
    [cartProductIds, progressPctByCourseId],
  );

  const continueLearning = React.useMemo(() => {
    return (learningQuery.data ?? [])
      .filter((item) => item.enrollment.status === "active")
      .sort((a, b) => b.enrollment.updated_at.localeCompare(a.enrollment.updated_at))
      .slice(0, 4)
      .map((item) => {
        const course = IS_BACKEND ? item.course : courses.find((c) => c.id === item.enrollment.course_id);
        if (!course) return null;
        return { course, progressPct: Math.min(item.enrollment.progress_pct, 100) };
      })
      .filter((entry) => entry !== null);
  }, [courses, learningQuery.data]);

  /* URL-synced filters --------------------------------------------------- */

  const rawQ = searchParams.get("q")?.trim() ?? "";
  const rawCategory = searchParams.get("category");
  const namedCategory = !rawCategory || rawCategory === "All" ? "all" : rawCategory;
  const category = IS_BACKEND ? (CATEGORY_ALIASES[namedCategory] ?? namedCategory) : namedCategory;
  const learningPath = IS_BACKEND ? "all" : (searchParams.get("path") ?? "all");
  const level = parseLevel(searchParams.get("level"));
  const price = parsePrice(searchParams.get("price"));
  const sort = parseSort(searchParams.get("sort"));
  const hasBadge = !IS_BACKEND && searchParams.get("badge") === "true";
  const certificate = IS_BACKEND && searchParams.get("certificate") === "true";
  const rawFormat = searchParams.get("format") ?? "all";
  const format = !IS_BACKEND || BACKEND_FORMATS.some((f) => f.value === rawFormat) ? rawFormat : "all";
  const duration = IS_BACKEND ? "all" : (searchParams.get("duration") ?? "all");
  const currentPage = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);

  const learningPaths = React.useMemo(() => listLearningPaths(false), []);
  const selectedPathCourseIds = React.useMemo(() => {
    if (learningPath === "all") return null;
    const found = learningPaths.find((p) => p.id === learningPath);
    if (!found) return null;
    return new Set(
      found.stages
        .flatMap((s) => s.milestones)
        .filter((m) => m.kind === "course")
        .map((m) => m.targetId),
    );
  }, [learningPath, learningPaths]);

  const [searchInput, setSearchInput] = React.useState(rawQ);
  const [prevQuery, setPrevQuery] = React.useState(rawQ);

  if (rawQ !== prevQuery) {
    setPrevQuery(rawQ);
    setSearchInput(rawQ);
  }

  const setParam = React.useCallback(
    (key: string, value: string, fallback: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value === "" || value === fallback) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
      // Reset page to 1 when filters change (unless page itself is changing)
      if (key !== "page") {
        params.delete("page");
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const clearFilters = React.useCallback(() => {
    router.replace(pathname, { scroll: false });
    setSearchInput("");
  }, [pathname, router]);

  // Debounced search input sync
  React.useEffect(() => {
    if (searchInput.trim() === rawQ) return;
    const timer = window.setTimeout(() => {
      setParam("q", searchInput.trim(), "");
    }, 250);
    return () => window.clearTimeout(timer);
  }, [rawQ, searchInput, setParam]);

  /* Filtering & sorting -------------------------------------------------- */

  const results = React.useMemo(() => {
    let list = courses;
    const needle = rawQ.toLowerCase();

    list = list.filter((course) => {
      if (category !== "all") {
        const matchesDirect = course.category.toLowerCase() === category.toLowerCase();
        const matchesCloudAlias =
          category === "Cloud Computing" && course.category === "Cloud & DevOps";
        const matchesSoftwareAlias =
          category === "Software Development" &&
          (course.category === "Programming" || course.category === "Software Engineering");
        if (!matchesDirect && !matchesCloudAlias && !matchesSoftwareAlias) return false;
      }
      if (selectedPathCourseIds && !selectedPathCourseIds.has(course.id)) return false;
      if (level !== "all" && course.level !== level) return false;
      if (price === "free" && !course.isFree) return false;
      if (price === "paid" && course.isFree) return false;
      if (hasBadge && !course.badge) return false;

      if (duration === "under-2" && course.durationHours >= 2) return false;
      if (duration === "2-to-5" && (course.durationHours < 2 || course.durationHours > 5)) return false;
      if (duration === "5-to-10" && (course.durationHours < 5 || course.durationHours > 10)) return false;
      if (duration === "over-10" && course.durationHours <= 10) return false;

      if (format === "lab" && course.type !== "lab" && !course.title.toLowerCase().includes("lab")) return false;
      if (format === "digital" && course.type !== "video") return false;
      if (format === "project" && course.type !== "project") return false;
      if (format === "assessment" && course.type !== "assessment") return false;

      if (needle) {
        const haystack =
          `${course.title} ${course.description} ${course.instructor} ${course.category} ${course.subcategory} ${(course.skills || []).join(" ")}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });

    const sorted = [...list];
    switch (sort) {
      case "rating":
        sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
        break;
      case "newest":
        sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        break;
      case "title-asc":
        sorted.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case "duration-asc":
        sorted.sort((a, b) => a.durationHours - b.durationHours);
        break;
      case "duration-desc":
        sorted.sort((a, b) => b.durationHours - a.durationHours);
        break;
      case "price-asc":
        sorted.sort((a, b) => a.priceCents - b.priceCents);
        break;
      default:
        sorted.sort((a, b) => b.studentCount - a.studentCount);
    }
    return sorted;
  }, [category, courses, duration, format, hasBadge, level, price, rawQ, selectedPathCourseIds, sort]);

  // Category counts based on active search
  const categoryCounts = React.useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of courses) {
      counts[c.category] = (counts[c.category] || 0) + 1;
    }
    return counts;
  }, [courses]);

  // Backend mode: the API filters, sorts and pages.
  const catalogQuery: CatalogQuery = {
    query: rawQ.slice(0, 200),
    category: category === "all" ? undefined : category,
    level,
    price,
    format: format as CatalogQuery["format"],
    certificateIncluded: certificate,
    sort: BACKEND_SORTS[sort] ?? "popular",
    page: currentPage,
    pageSize: COURSES_PER_PAGE,
  };
  const remote = useQuery({
    queryKey: ["catalog", catalogQuery],
    queryFn: () => searchCatalog(catalogQuery),
    enabled: IS_BACKEND,
    placeholderData: keepPreviousData,
  });

  // Pagination calculation
  const totalCourses = IS_BACKEND ? (remote.data?.estimatedTotalHits ?? 0) : results.length;
  const totalPages = Math.max(1, Math.ceil(totalCourses / COURSES_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedCourses = IS_BACKEND
    ? (remote.data?.hits ?? []).map((course) => toCard(course, progressPctByCourseId.get(course.id)))
    : results.slice((safePage - 1) * COURSES_PER_PAGE, safePage * COURSES_PER_PAGE);

  // A page number past the end (stale link) would otherwise show an empty grid.
  const pastEnd = IS_BACKEND && !remote.isPlaceholderData && totalCourses > 0 && currentPage > totalPages;
  React.useEffect(() => {
    if (pastEnd) setParam("page", String(totalPages), "1");
  }, [pastEnd, setParam, totalPages]);

  const hasActiveFilters =
    rawQ !== "" ||
    category !== "all" ||
    learningPath !== "all" ||
    level !== "all" ||
    price !== "all" ||
    hasBadge ||
    certificate ||
    format !== "all" ||
    duration !== "all";

  const filterState: EnterpriseFilterState = {
    domain: category,
    learningPath,
    format,
    level,
    hasBadge,
    certificate,
    duration,
    price,
  };

  const handleFilterChange = (key: keyof EnterpriseFilterState, val: string | boolean) => {
    if (key === "domain") setParam("category", String(val), "all");
    else if (key === "learningPath") setParam("path", String(val), "all");
    else if (key === "hasBadge") setParam("badge", val ? "true" : "", "");
    else if (key === "certificate") setParam("certificate", val ? "true" : "", "");
    else setParam(key, String(val), "all");
  };

  const chips = [
    rawQ && {
      label: `Keyword: “${rawQ}”`,
      onRemove: () => {
        setSearchInput("");
        setParam("q", "", "");
      },
    },
    category !== "all" && { label: `Domain: ${category}`, onRemove: () => setParam("category", "all", "all") },
    learningPath !== "all" && {
      label: `Path: ${learningPaths.find((p) => p.id === learningPath)?.title ?? learningPath}`,
      onRemove: () => setParam("path", "all", "all"),
    },
    level !== "all" && { label: `Level: ${level}`, onRemove: () => setParam("level", "all", "all") },
    format !== "all" && { label: `Format: ${format}`, onRemove: () => setParam("format", "all", "all") },
    duration !== "all" && { label: `Duration: ${duration}`, onRemove: () => setParam("duration", "all", "all") },
    hasBadge && { label: "Awards a badge", onRemove: () => setParam("badge", "", "") },
    certificate && { label: "Awards a certificate", onRemove: () => setParam("certificate", "", "") },
    price !== "all" && { label: `Price: ${price}`, onRemove: () => setParam("price", "all", "all") },
  ].filter((chip): chip is { label: string; onRemove: () => void } => Boolean(chip));

  return (
    <MarketplaceStateProvider value={marketplaceState}>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 pb-20 pt-10 sm:px-6 lg:px-8">
        <section aria-labelledby="catalog-heading" className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 id="catalog-heading" className="font-display text-h1 text-foreground">
                Explore Courses
              </h1>
              <p className="mt-2 text-muted-foreground">Cloud, security, systems and AI.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" asChild>
                <Link href="/learning-paths">Learning paths</Link>
              </Button>
              {userId && (
                <Button variant="outline" asChild>
                  <Link href="/dashboard">My learning</Link>
                </Button>
              )}
            </div>
          </div>

          <div className="relative w-full">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              maxLength={200}
              placeholder="Search courses"
              aria-label="Search courses"
              className="pl-10 pr-12"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setParam("q", "", "");
                }}
                className="absolute right-0 top-0 grid size-11 place-items-center rounded-md text-muted-foreground hover:text-foreground"
                aria-label="Clear search input"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </section>

        {continueLearning.length > 0 && !hasActiveFilters && (
          <section aria-label="Continue your in-progress courses">
            <h2 className="mb-3 font-display text-base font-semibold text-foreground">In progress</h2>
            <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {continueLearning.map(({ course, progressPct }) => (
                <li key={course.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <h3 className="break-words text-sm font-medium text-foreground">{course.title}</h3>
                    <p className="text-xs text-muted-foreground">{progressPct}% completed</p>
                  </div>
                  <Button variant="outline" asChild>
                    <Link href={`/courses/${course.id}/learn`} aria-label={`Resume ${course.title}`}>
                      Resume
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Sheet open={mobileFilterOpen} onOpenChange={setMobileFilterOpen}>
              <SheetTrigger asChild>
                <Button variant="outline">
                  <Filter aria-hidden="true" />
                  Filters{chips.length > 0 && ` (${chips.length})`}
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-full max-w-xs overflow-y-auto">
                <SheetHeader>
                  <SheetTitle>Filter courses</SheetTitle>
                  <SheetDescription className="sr-only">Narrow the course list.</SheetDescription>
                </SheetHeader>
                <EnterpriseFilterRail
                  filters={filterState}
                  onFilterChange={(k, v) => {
                    handleFilterChange(k, v);
                    setMobileFilterOpen(false);
                  }}
                  onClearFilters={() => {
                    clearFilters();
                    setMobileFilterOpen(false);
                  }}
                  totalResults={IS_BACKEND ? undefined : courses.length}
                  categoryCounts={IS_BACKEND ? undefined : categoryCounts}
                />
              </SheetContent>
            </Sheet>

            <Select value={sort} onValueChange={(val) => setParam("sort", val, "popular")}>
              <SelectTrigger className="w-[210px] max-w-full" aria-label="Sort courses">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {SORTS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value} className="min-h-11">
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {chips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {chips.map((chip) => (
                <FilterChip key={chip.label} label={chip.label} onRemove={chip.onRemove} />
              ))}
              <Button variant="ghost" onClick={clearFilters}>
                Clear all
              </Button>
            </div>
          )}

          {IS_BACKEND && remote.isPending ? (
            <SkeletonCourseGrid count={6} />
          ) : IS_BACKEND && remote.isError ? (
            <ErrorState message={apiErrorMessage(remote.error)} onRetry={() => void remote.refetch()} />
          ) : (
          <>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {totalCourses === 0
              ? "No courses found"
              : `${(safePage - 1) * COURSES_PER_PAGE + 1}–${Math.min(safePage * COURSES_PER_PAGE, totalCourses)} of ${totalCourses} courses`}
          </p>

          {totalCourses === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-card px-4 py-16 text-center">
              <h2 className="font-display text-h3 text-foreground">
                {IS_BACKEND && !hasActiveFilters ? "No courses yet" : "No courses match"}
              </h2>
              <p className="text-sm text-muted-foreground">
                {IS_BACKEND && !hasActiveFilters
                  ? "New courses appear here once they are published."
                  : "Try a different search or fewer filters."}
              </p>
              {hasActiveFilters && (
                <Button variant="outline" onClick={clearFilters}>
                  Clear all filters
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {pagedCourses.map((course) => (
                  <CourseCard key={course.id} course={course} />
                ))}
              </div>

              {totalPages > 1 && (
                <nav aria-label="Catalog pagination" className="flex flex-wrap items-center justify-center gap-2 pt-6">
                  <Button
                    variant="outline"
                    disabled={safePage <= 1}
                    onClick={() => setParam("page", String(safePage - 1), "1")}
                  >
                    <ChevronLeft aria-hidden="true" />
                    Previous
                  </Button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <Button
                      key={p}
                      variant={p === safePage ? "default" : "outline"}
                      size="icon"
                      onClick={() => setParam("page", String(p), "1")}
                      aria-label={`Page ${p}`}
                      aria-current={p === safePage ? "page" : undefined}
                    >
                      {p}
                    </Button>
                  ))}
                  <Button
                    variant="outline"
                    disabled={safePage >= totalPages}
                    onClick={() => setParam("page", String(safePage + 1), "1")}
                  >
                    Next
                    <ChevronRight aria-hidden="true" />
                  </Button>
                </nav>
              )}
            </>
          )}
          </>
          )}
        </div>
      </div>
    </MarketplaceStateProvider>
  );
}

/* ------------------------------------------------------------------ */
/*  Param parsing helpers                                              */
/* ------------------------------------------------------------------ */

function parseLevel(value: string | null): LevelFilter {
  return value === "beginner" || value === "intermediate" || value === "advanced"
    ? value
    : "all";
}

function parsePrice(value: string | null): PriceFilter {
  return value === "free" || value === "paid" ? value : "all";
}

function parseSort(value: string | null): SortKey {
  return SORTS.some((s) => s.value === value) ? (value as SortKey) : "popular";
}
