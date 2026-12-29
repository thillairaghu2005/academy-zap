"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { AUTH_MODE } from "@/lib/config";
import { listLearningPaths } from "@/lib/data/learning-paths";
import { listPaths } from "@/lib/fixtures/services/paths";

const backend = AUTH_MODE === "backend";

/**
 * Published paths for cards and menus. The demo reads its store directly, which keeps its stage
 * counts and renders on the server; the backend's paths are lists of courses.
 */
export function usePathTeasers() {
  const api = useQuery({ queryKey: ["paths"], queryFn: listPaths, enabled: backend });
  const demo = React.useMemo(
    () =>
      backend
        ? []
        : listLearningPaths(false).map((path) => ({
            ...path,
            size: `${path.estimatedHours}h · ${path.stages.length} stages`,
          })),
    [],
  );
  if (!backend) return demo;
  return (api.data ?? []).map((path) => ({
    ...path,
    size: `${path.total_hours}h · ${path.course_count} ${path.course_count === 1 ? "course" : "courses"}`,
  }));
}
