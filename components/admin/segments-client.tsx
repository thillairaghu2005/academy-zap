"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Filter } from "lucide-react";
import { toast } from "sonner";

import type { Segment, UserFilters } from "@/lib/contracts/customers";
import { deleteSegment, listSegments } from "@/lib/fixtures/services/customers";
import { useSession } from "@/components/providers/session-provider";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageContainer } from "@/components/shared/page-container";
import { SkeletonCard } from "@/components/shared/skeletons";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { errorText, filtersToQuery, roleLabel } from "@/components/admin/customer-shared";

function describe(filters: UserFilters): string {
  return (
    [
      filters.search && `matches “${filters.search}”`,
      filters.role && roleLabel(filters.role),
      filters.status && (filters.status === "active" ? "active" : "deactivated"),
      filters.tag && `tag ${filters.tag}`,
      filters.active_within_days && `active in last ${filters.active_within_days} days`,
      filters.inactive_for_days && `inactive ${filters.inactive_for_days}+ days`,
    ]
      .filter(Boolean)
      .join(" · ") || "Everyone"
  );
}

export function SegmentsClient() {
  const { user: actor } = useSession();
  const queryClient = useQueryClient();
  const [deleting, setDeleting] = React.useState<Segment | null>(null);
  const query = useQuery({
    queryKey: ["admin-segments"],
    queryFn: () => listSegments(actor!),
    enabled: Boolean(actor),
  });
  const remove = useMutation({
    mutationFn: (segment: Segment) => deleteSegment(segment.id, actor!),
    onSuccess: () => {
      toast.success("Segment deleted.");
      setDeleting(null);
      queryClient.invalidateQueries({ queryKey: ["admin-segments"] });
    },
    onError: (error) => toast.error(errorText(error)),
  });

  return (
    <PageContainer narrow>
      <h1 className="font-display text-h1">Segments</h1>
      <p className="mt-1 text-sm text-muted-foreground">Saved user filters.</p>

      <div className="mt-6">
        {query.isError ? (
          <ErrorState
            title="Couldn't load segments"
            message={errorText(query.error)}
            onRetry={() => query.refetch()}
          />
        ) : !query.data ? (
          <div role="status" aria-label="Loading segments">
            <SkeletonCard className="h-24" />
          </div>
        ) : query.data.length === 0 ? (
          <EmptyState
            icon={Filter}
            title="No segments"
            description="Filter the users list, then choose Save segment."
            action={
              <Button asChild>
                <Link href="/admin/users">Go to users</Link>
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {query.data.map((segment) => (
              <li key={segment.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <h2 className="break-words font-medium">{segment.name}</h2>
                  <p className="break-words text-sm text-muted-foreground">
                    {segment.user_count} {segment.user_count === 1 ? "user" : "users"} ·{" "}
                    {describe(segment.filters)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link
                      href={`/admin/users?${filtersToQuery(segment.filters)}`}
                      aria-label={`Open ${segment.name}`}
                    >
                      Open
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Delete ${segment.name}`}
                    onClick={() => setDeleting(segment)}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete segment?"
        description={`“${deleting?.name}” is removed. Users are not changed.`}
        confirmLabel="Delete"
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </PageContainer>
  );
}
