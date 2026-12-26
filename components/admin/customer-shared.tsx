"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import type { UserFilters } from "@/lib/contracts/customers";
import type { SessionRole } from "@/lib/contracts/session";
import { listStudioCourses } from "@/lib/fixtures/services/studio";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const ROLES: { value: SessionRole; label: string }[] = [
  { value: "super_admin", label: "Super Admin" },
  { value: "admin", label: "Administrator" },
  { value: "author", label: "Author" },
  { value: "intern", label: "Intern" },
  { value: "student", label: "Student" },
];

/** Mirrors backend/admin/routes/users.py: an admin manages only these roles. */
export const ADMIN_MANAGED: SessionRole[] = ["student", "intern", "author"];

export const roleLabel = (role: SessionRole) => ROLES.find((r) => r.value === role)?.label ?? role;

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Please try again later.";

export const usePublishedCourses = () =>
  useQuery({
    queryKey: ["admin-published-courses"],
    queryFn: listStudioCourses,
    select: (courses) => courses.filter((course) => course.status === "published"),
  });

/** A segment opens as `/admin/users?<filters>`. */
export function filtersToQuery(filters: UserFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, String(value));
  }
  return params.toString();
}

export function filtersFromQuery(params: URLSearchParams): UserFilters {
  const role = ROLES.find((r) => r.value === params.get("role"))?.value;
  const status = params.get("status");
  const days = (key: string) => {
    const value = Number(params.get(key));
    return Number.isInteger(value) && value > 0 ? value : undefined;
  };
  return {
    search: params.get("search") ?? undefined,
    role,
    status: status === "active" || status === "inactive" ? status : undefined,
    tag: params.get("tag") ?? undefined,
    active_within_days: days("active_within_days"),
    inactive_for_days: days("inactive_for_days"),
  };
}

/** A one-time set-password link: shown in a field so it can also be copied by hand. */
export function CopyLink({ url, label }: { url: string; label: string }) {
  const copy = () =>
    navigator.clipboard.writeText(url).then(
      () => toast.success("Link copied."),
      () => toast.error("Couldn't copy. Select the link and copy it."),
    );
  return (
    <div className="flex min-w-0 gap-2">
      <Input readOnly value={url} aria-label={label} onFocus={(e) => e.target.select()} />
      <Button type="button" variant="outline" onClick={copy} aria-label={`Copy ${label}`}>
        Copy
      </Button>
    </div>
  );
}
