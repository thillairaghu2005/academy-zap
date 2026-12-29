"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  FlaskConical,
  Bookmark,
  BookmarkCheck,
  LoaderCircle,
  Search,
  X,
} from "lucide-react";

import type { Lab, LabDifficulty } from "@/lib/contracts/lab";
import type { CatalogProduct } from "@/lib/contracts/commerce";
import { searchLabs } from "@/lib/data/lab-facade";
import { listCatalogProducts } from "@/lib/fixtures/services/commerce";
import { AddToCartButton } from "@/components/commerce/add-to-cart-button";
import { BuyNowButton } from "@/components/commerce/buy-now-button";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageContainer } from "@/components/shared/page-container";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { SkeletonLabGrid } from "@/components/shared/skeletons";
import { isLabBookmarked, toggleLabBookmark } from "@/lib/fixtures/store/lab-bookmarks";
import { subscribeDemoStorage } from "@/lib/fixtures/store/storage";
import { REAL_BACKEND } from "@/lib/features";

/* ------------------------------------------------------------------ */
/*  Lab catalog — the F3 landing surface.                              */
/*  Wired to the mock Meilisearch-shaped searchLabs() API.             */
/*                                                                     */
/*  States: loading (skeleton grid), empty (zzzz), error (boom),       */
/*          happy path.                                                */
/* ------------------------------------------------------------------ */

const DIFFICULTIES: { value: LabDifficulty | "all"; label: string }[] = [
  { value: "all", label: "All difficulties" },
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

function LabCard({ lab, product }: { lab: Lab; product?: CatalogProduct }) {
  const [bookmarked, setBookmarked] = React.useState(() => isLabBookmarked(lab.id));
  React.useEffect(() => {
    const sync = () => setBookmarked(isLabBookmarked(lab.id));
    return subscribeDemoStorage(sync);
  }, [lab.id]);
  const difficulty = DIFFICULTIES.find((d) => d.value === lab.difficulty)?.label;

  return (
    <Card className="relative flex h-full flex-col hover:border-border-strong">
      <Link href={`/labs/${lab.id}`} className="flex flex-1 flex-col gap-3 rounded-xl p-5">
        <h2 className="pr-12 font-display text-h3 text-foreground">{lab.title}</h2>
        <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{lab.description}</p>
        <p className="mt-auto text-xs text-muted-foreground">
          {difficulty} · {lab.estimated_minutes} min · {lab.objectives.length} objectives · {lab.category}
          {lab.requires_gui ? " · Desktop" : ""}
        </p>
      </Link>

      <button
        type="button"
        onClick={() => setBookmarked(toggleLabBookmark(lab.id))}
        className="absolute right-2 top-2 grid size-11 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
        aria-label={bookmarked ? `Remove ${lab.title} from bookmarks` : `Bookmark ${lab.title}`}
        aria-pressed={bookmarked}
      >
        {bookmarked ? <BookmarkCheck className="size-4 text-foreground" /> : <Bookmark className="size-4" />}
      </button>

      {/* Purchasable lab pass → Buy now + Add to cart (Task 3) */}
      {product ? (
        <div className="flex flex-wrap gap-2 px-5 pb-5">
          <AddToCartButton productId={lab.id} className="flex-1" />
          <BuyNowButton productId={lab.id} className="flex-1" />
        </div>
      ) : null}
    </Card>
  );
}

export function LabCatalogClient({ initialData }: { initialData?: Lab[] }) {
  const searchParams = useSearchParams();

  const initialQuery = searchParams.get("q") ?? "";
  const initialDifficulty = (searchParams.get("difficulty") ?? "all") as
    | LabDifficulty
    | "all";

  const [query, setQuery] = React.useState(initialQuery);
  const [difficulty, setDifficulty] = React.useState<
    LabDifficulty | "all"
  >(initialDifficulty);

  const debouncedQuery = useDebouncedValue(query, 300);

  // Sync URL params (same discipline as the F1 catalog).
  React.useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedQuery) params.set("q", debouncedQuery);
    if (difficulty !== "all") params.set("difficulty", difficulty);
    const str = params.toString();
    window.history.replaceState(null, "", `/labs${str ? `?${str}` : ""}`);
  }, [debouncedQuery, difficulty]);

  const applyQuery = (next: string) => setQuery(next);
  const applyDifficulty = (next: LabDifficulty | "all") =>
    setDifficulty(next);
  const clearFilters = () => {
    setQuery("");
    setDifficulty("all");
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    // Difficulty is filtered from this catalog below, so it must not trigger
    // another identical request to the backend.
    queryKey: ["labs", debouncedQuery],
    queryFn: () => searchLabs(debouncedQuery),
    initialData: difficulty === "all" && !debouncedQuery ? initialData : undefined,
  });

  const catalogQuery = useQuery({
    queryKey: ["catalog-products"],
    queryFn: () => listCatalogProducts(),
    enabled: !REAL_BACKEND,
  });
  const products = new Map(
    catalogQuery.data?.map((p) => [p.product_id, p]) ?? [],
  );

  const visible = data?.filter(
    (lab) => difficulty === "all" || lab.difficulty === difficulty,
  );

  return (
    <PageContainer className="pb-16">
      <h1 className="font-display text-h1 text-foreground">Virtual labs</h1>
      <p className="mt-2 text-muted-foreground">Practise in a sandbox, right in your browser.</p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="q"
            aria-label="Search labs"
            placeholder="Search labs…"
            value={query}
            onChange={(e) => applyQuery(e.target.value)}
            className="pl-9 pr-11"
          />
          {query ? (
              <button
                type="button"
                onClick={() => applyQuery("")}
                className="absolute right-0 top-0 grid size-11 place-items-center rounded-md text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>

        <Select
          value={difficulty}
          onValueChange={(v) => applyDifficulty(v as LabDifficulty | "all")}
        >
          <SelectTrigger className="w-full sm:w-fit sm:min-w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DIFFICULTIES.map((d) => (
              <SelectItem key={d.value} value={d.value}>
                {d.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="mt-8">
        {isLoading ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" />
              Loading labs…
            </div>
            <SkeletonLabGrid count={6} />
          </div>
        ) : isError ? (
          <ErrorState
            title="Lab catalog unavailable"
            message={
              error instanceof Error
                ? error.message
                : "The lab catalog demo data is unavailable."
            }
            code="LABS_ERR"
            onRetry={() => refetch()}
          />
        ) : visible && visible.length === 0 ? (
          <EmptyState
            icon={FlaskConical}
            title="No labs found"
            description={
              debouncedQuery
                ? `No labs match "${debouncedQuery}". Try a different term or clear the filters.`
                : "No labs match the selected difficulty."
            }
            action={
              debouncedQuery || difficulty !== "all" ? (
                <Button variant="outline" onClick={clearFilters}>
                  Clear all filters
                </Button>
              ) : undefined
            }
          />
        ) : visible ? (
          <>
            <p className="mb-4 text-sm text-muted-foreground">
              {visible.length} {visible.length === 1 ? "lab" : "labs"} available
            </p>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((lab) => (
                <LabCard key={lab.id} lab={lab} product={products.get(lab.id)} />
              ))}
            </div>
          </>
        ) : null}
      </div>
    </PageContainer>
  );
}
