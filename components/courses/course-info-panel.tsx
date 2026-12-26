"use client";

import type { Course } from "@/lib/contracts/content";
import { Button } from "@/components/ui/button";

interface CourseInfoPanelProps {
  course: Course;
  onStartTopic?: (lessonId: string) => void;
}

export function CourseInfoPanel({ course, onStartTopic }: CourseInfoPanelProps) {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {course.category} · <span className="capitalize">{course.level}</span> · {course.estimated_hours} {course.estimated_hours === 1 ? "hour" : "hours"} ·{" "}
          {course.language}
        </p>
        <h2 className="break-words font-display text-h2 text-foreground">{course.title}</h2>
        <p className="text-muted-foreground">{course.subtitle}</p>
        <p className="text-sm text-muted-foreground">
          {[course.instructor.display_name, course.instructor.title].filter(Boolean).join(", ")}
          {course.review_count > 0 && ` · ${course.rating.toFixed(1)} from ${course.review_count.toLocaleString()} reviews`}
        </p>
        <p className="text-sm text-muted-foreground">{course.description}</p>
      </div>

      {course.syllabus.map((section) => (
        <section key={section.id} className="rounded-lg border border-border bg-card">
          <h3 className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">{section.title}</h3>
          <ul className="divide-y divide-border">
            {section.lessons.map((lesson) => (
              <li key={lesson.id} className="flex min-h-11 items-center gap-3 px-4 py-2">
                <span className="min-w-0 flex-1 text-sm text-foreground">{lesson.title}</span>
                {lesson.duration_seconds > 0 && (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {Math.round(lesson.duration_seconds / 60)} min
                  </span>
                )}
                {onStartTopic && (
                  <Button variant="outline" onClick={() => onStartTopic(lesson.id)} aria-label={`Open ${lesson.title}`}>
                    Open
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
