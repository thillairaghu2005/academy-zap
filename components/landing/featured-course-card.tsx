import Link from "next/link";

import type { CourseSummary } from "@/lib/contracts/content";

export function FeaturedCourseCard({ course }: { course: CourseSummary }) {
  const price = course.price_cents === 0 ? "Free" : `₹${(course.price_cents / 100).toLocaleString("en-IN")}`;

  return (
    <Link
      href={`/courses/${course.id}`}
      aria-label={course.title}
      className="flex h-full min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-5 transition-colors hover:border-border-strong motion-reduce:transition-none"
    >
      <span className="text-xs capitalize text-muted-foreground">{course.category}</span>
      <h3 className="line-clamp-2 break-words font-display text-base font-semibold leading-snug">{course.title}</h3>
      <p className="truncate text-xs text-muted-foreground">{course.instructor_name}</p>
      <p className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-muted-foreground">
        <span className="capitalize">
          {course.level} · {course.estimated_hours}h
        </span>
        <span className="text-sm font-semibold text-foreground">{price}</span>
      </p>
    </Link>
  );
}
