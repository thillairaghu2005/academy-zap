"use client";

import * as React from "react";
import Link from "next/link";

import type { MarketplaceCourse } from "@/lib/fixtures/seed/marketplace";
import { useMarketplaceState } from "@/components/courses/marketplace/hover-preview";
import { CourseThumbnail } from "@/components/courses/marketplace/course-thumbnail";
import { formatMarketPrice } from "@/components/courses/marketplace/price-format";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

/** Catalog card. The title link covers the whole card. */
export const CourseCard = React.memo(function CourseCard({
  course,
  className,
}: {
  course: Pick<
    MarketplaceCourse,
    "id" | "title" | "description" | "category" | "level" | "durationHours" | "priceCents" | "isFree" | "progressPercent"
  >;
  className?: string;
}) {
  const { enrolledCourseIds } = useMarketplaceState();
  const enrolled = enrolledCourseIds.has(course.id);
  const progressPct = Math.round((course.progressPercent ?? 0) * 100);
  const action = progressPct >= 100 ? "Review course" : progressPct > 0 ? "Continue learning" : "Start learning";

  return (
    <article
      data-course-card={course.id}
      className={cn(
        "relative flex h-full min-w-0 flex-col break-words overflow-hidden rounded-lg border border-border bg-card hover:border-border-strong has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-ring",
        className,
      )}
    >
      <CourseThumbnail courseId={course.id} />

      <div className="flex flex-1 flex-col gap-2 p-5">
        <p className="text-xs text-muted-foreground">
          {course.category} · <span className="capitalize">{course.level}</span>
          {course.durationHours > 0 && ` · ${course.durationHours}h`}
        </p>
        <h3 className="font-display text-base font-semibold leading-snug text-foreground">
          <Link
            href={enrolled ? `/courses/${course.id}/learn` : `/courses/${course.id}`}
            className="outline-none focus-visible:outline-none after:absolute after:inset-0"
          >
            {course.title}
          </Link>
        </h3>
        <p className="line-clamp-2 text-sm text-muted-foreground">{course.description}</p>

        <div className="mt-auto pt-3 text-sm">
          {enrolled ? (
            <div className="space-y-2">
              <div className="flex justify-between gap-2">
                <span className="font-medium text-foreground">{action}</span>
                <span className="tabular-nums text-muted-foreground">{progressPct}%</span>
              </div>
              <Progress value={progressPct} aria-label={`${course.title} progress`} className="h-1.5" />
            </div>
          ) : (
            <span className="font-medium text-foreground">
              {course.isFree ? "Free" : formatMarketPrice(course.priceCents)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
});
