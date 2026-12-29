"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";

import { listPaths } from "@/lib/fixtures/services/paths";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageContainer } from "@/components/shared/page-container";
import { SkeletonLines } from "@/components/shared/skeletons";

export function LearningPaths() {
  const [category, setCategory] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const query = useQuery({ queryKey: ["paths"], queryFn: listPaths });

  const paths = query.data ?? [];
  const categories = [...new Set(paths.map((p) => p.category))];
  const q = search.trim().toLowerCase();
  const filtered = paths.filter(
    (p) =>
      (category === "all" || p.category === category) &&
      [p.title, p.role, p.summary, p.category, ...p.skills].some((text) =>
        text.toLowerCase().includes(q),
      ),
  );

  return (
    <PageContainer className="pb-16">
      <h1 className="font-display text-h1 text-foreground">Learning Paths</h1>
      <p className="mt-2 text-muted-foreground">Courses, in order.</p>

      <div className="mt-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
          {["all", ...categories].map((name) => (
            <Button
              key={name}
              variant={category === name ? "default" : "outline"}
              aria-pressed={category === name}
              onClick={() => setCategory(name)}
            >
              {name === "all" ? `All (${paths.length})` : name}
            </Button>
          ))}
        </div>
        <div className="relative w-full md:w-96">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search paths, roles, or skills…"
            aria-label="Search learning paths"
            className="pl-9"
          />
        </div>
      </div>

      <div className="mt-8">
        {query.isPending ? (
          <SkeletonLines count={6} />
        ) : query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Search}
            title={paths.length === 0 ? "No learning paths yet" : "No learning paths match"}
            description={
              paths.length === 0 ? "Published paths appear here." : "Try another category or search."
            }
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((path) => (
              <Card key={path.id} className="flex h-full flex-col gap-3 p-5">
                <p className="text-xs text-muted-foreground">{path.role}</p>
                <h2 className="font-display text-h3 text-foreground">{path.title}</h2>
                <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                  {path.summary}
                </p>
                <p className="mt-auto text-xs text-muted-foreground">
                  {path.difficulty} · {path.total_hours} hours · {path.course_count} courses
                </p>
                <Button variant="outline" className="w-full" asChild>
                  <Link href={`/learning-paths/${path.id}`}>View path</Link>
                </Button>
              </Card>
            ))}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
