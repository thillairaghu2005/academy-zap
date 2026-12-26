"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { toast } from "sonner";

import type { BulkResult, CustomerRow, UserFilters } from "@/lib/contracts/customers";
import type { SessionRole } from "@/lib/contracts/session";
import {
  bulkEnrolUsers,
  bulkTagUsers,
  createSegment,
  exportUsersCsv,
  listCustomers,
  listUserTags,
} from "@/lib/fixtures/services/customers";
import { formatDate } from "@/lib/format-admin";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useSession } from "@/components/providers/session-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageContainer } from "@/components/shared/page-container";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { RoleBadge } from "@/components/admin/status-badges";
import {
  ADMIN_MANAGED,
  errorText,
  filtersFromQuery,
  roleLabel,
  ROLES,
  usePublishedCourses,
} from "@/components/admin/customer-shared";
import { Field, NativeSelect } from "@/components/instructor/fields";
import { updateUser, type UserPatch } from "@/components/admin/users-api";

const PAGE_SIZE = 10;

/** `<kind>:<days>` values for the last-active filter. */
const ACTIVITY = ["active:7", "active:30", "inactive:14", "inactive:30", "inactive:90"];

const activityLabel = (value: string) => {
  const [kind, days] = value.split(":");
  return kind === "active" ? `Active in last ${days} days` : `Inactive ${days}+ days`;
};

export function AdminUsersClient() {
  const queryClient = useQueryClient();
  const { user: actor } = useSession();

  const searchParams = useSearchParams();
  const [filters, setFilters] = React.useState<UserFilters>(() => filtersFromQuery(searchParams));
  const [page, setPage] = React.useState(1);
  const [pending, setPending] = React.useState<{ user: CustomerRow; patch: UserPatch } | null>(null);
  /** id → name, kept across pages. Cleared when the filters change. */
  const [selected, setSelected] = React.useState<Map<string, string>>(() => new Map());
  const [skipped, setSkipped] = React.useState<string[]>([]);
  const [tag, setTag] = React.useState("");
  const [courseId, setCourseId] = React.useState("");
  const [segmentName, setSegmentName] = React.useState<string | null>(null);
  const search = useDebouncedValue(filters.search?.trim() ?? "", 300);
  const query: UserFilters = { ...filters, search: search || undefined };
  const filtered = Object.values(filters).some(Boolean);

  const change = (next: UserFilters) => {
    setFilters((current) => ({ ...current, ...next }));
    setPage(1);
    setSelected(new Map());
    setSkipped([]);
  };

  const usersQuery = useQuery({
    queryKey: ["admin-users", query, page],
    queryFn: () =>
      listCustomers({ ...query, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }, actor!),
    placeholderData: keepPreviousData,
    enabled: Boolean(actor),
  });
  const tagsQuery = useQuery({
    queryKey: ["admin-user-tags"],
    queryFn: () => listUserTags(actor!),
    enabled: Boolean(actor),
  });
  const coursesQuery = usePublishedCourses();

  // A change under a filter can empty the last page.
  if (page > 1 && !usersQuery.isFetching && usersQuery.data?.items.length === 0) {
    setPage(page - 1);
  }

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    queryClient.invalidateQueries({ queryKey: ["admin-user-tags"] });
  };

  const bulk = useMutation({
    mutationFn: (action: "add" | "remove" | "enrol"): Promise<BulkResult> => {
      const user_ids = [...selected.keys()];
      return action === "enrol"
        ? bulkEnrolUsers({ user_ids, course_id: courseId }, actor!)
        : bulkTagUsers({ user_ids, [action]: [tag.trim()] }, actor!);
    },
    onSuccess: (result, action) => {
      toast.success(`${action === "enrol" ? "Enrolled" : "Updated"} ${result.updated} user(s).`);
      setSkipped(
        result.skipped.map((s) => `${selected.get(s.user_id) ?? s.user_id}: ${s.reason}`),
      );
      setSelected(new Map());
      refresh();
    },
    onError: (error) => toast.error(errorText(error)),
  });

  const exportCsv = useMutation({
    mutationFn: () => exportUsersCsv(query, actor!),
    onSuccess: (csv) => {
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "users.csv";
      link.click();
      URL.revokeObjectURL(url);
    },
    onError: (error) => toast.error(errorText(error)),
  });

  const saveSegment = useMutation({
    mutationFn: (name: string) => createSegment(name, query, actor!),
    onSuccess: (segment) => {
      toast.success(`Saved segment “${segment.name}”.`);
      setSegmentName(null);
      queryClient.invalidateQueries({ queryKey: ["admin-segments"] });
    },
    onError: (error) => toast.error(errorText(error)),
  });

  const mutation = useMutation({
    mutationFn: ({ user, patch }: { user: CustomerRow; patch: UserPatch }) =>
      updateUser(user, patch, actor!),
    onSuccess: (updated, { patch }) => {
      toast.success(
        "role" in patch
          ? `${updated.display_name} is now ${roleLabel(updated.role)}.`
          : `${updated.display_name} ${updated.is_active ? "reactivated" : "deactivated"}.`,
      );
      setPending(null);
      refresh();
    },
    onError: (error) => toast.error(errorText(error)),
  });

  const canManage = (user: CustomerRow) =>
    user.id !== actor?.id &&
    (actor?.role === "super_admin" || ADMIN_MANAGED.includes(user.role));
  const assignable = ROLES.filter(
    (r) => actor?.role === "super_admin" || ADMIN_MANAGED.includes(r.value),
  );

  const columns: DataTableColumn<CustomerRow>[] = [
    {
      key: "name",
      header: "User",
      cell: (u) => (
        <div className="min-w-0">
          <Link
            href={`/admin/users/${u.id}`}
            className="inline-flex min-h-11 items-center font-medium underline underline-offset-4"
          >
            {u.display_name}
          </Link>
          <p className="truncate text-caption text-muted-foreground">{u.email}</p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      cell: (u) =>
        canManage(u) ? (
          <Select
            value={u.role}
            // Next tick: otherwise the Enter that picks a role also presses the dialog's Cancel.
            onValueChange={(next) =>
              setTimeout(() => setPending({ user: u, patch: { role: next as SessionRole } }))
            }
          >
            <SelectTrigger className="w-40" aria-label={`Role for ${u.display_name}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {assignable.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <RoleBadge role={u.role} />
        ),
    },
    {
      key: "status",
      header: "Status",
      cell: (u) => (
        <span className={u.is_active ? undefined : "text-muted-foreground"}>
          {u.is_active ? "Active" : "Deactivated"}
        </span>
      ),
    },
    {
      key: "last_active",
      header: "Last active",
      cell: (u) => (
        <span className="whitespace-nowrap text-muted-foreground">
          {u.last_active_at ? formatDate(u.last_active_at) : "Never"}
        </span>
      ),
    },
    {
      key: "tags",
      header: "Tags",
      cell: (u) => <span className="text-muted-foreground">{u.tags.join(", ") || "—"}</span>,
    },
  ];

  const deactivating = pending && "is_active" in pending.patch && !pending.patch.is_active;

  const activity = filters.active_within_days
    ? `active:${filters.active_within_days}`
    : filters.inactive_for_days
      ? `inactive:${filters.inactive_for_days}`
      : "";
  const activityOptions = !activity || ACTIVITY.includes(activity) ? ACTIVITY : [activity, ...ACTIVITY];
  const tagOptions = [...new Set([...(filters.tag ? [filters.tag] : []), ...(tagsQuery.data ?? [])])];

  return (
    <PageContainer>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-h1">Users</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {actor?.role === "super_admin"
              ? "Manage roles and access."
              : "Manage learner and author accounts."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/admin/users/import">Import CSV</Link>
          </Button>
          <Button variant="outline" onClick={() => exportCsv.mutate()} disabled={exportCsv.isPending}>
            Export CSV
          </Button>
          <Button variant="outline" onClick={() => setSegmentName("")} disabled={!filtered}>
            Save segment
          </Button>
        </div>
      </div>

      <div role="search" className="mt-6 flex flex-col gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            maxLength={120}
            className="pl-9"
            aria-label="Search users"
            placeholder="Search users…"
            value={filters.search ?? ""}
            onChange={(e) => change({ search: e.target.value || undefined })}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Role">
            <NativeSelect
              value={filters.role ?? ""}
              onChange={(e) => change({ role: (e.target.value || undefined) as SessionRole })}
            >
              <option value="">All roles</option>
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Status">
            <NativeSelect
              value={filters.status ?? ""}
              onChange={(e) =>
                change({ status: (e.target.value || undefined) as UserFilters["status"] })
              }
            >
              <option value="">Any status</option>
              <option value="active">Active</option>
              <option value="inactive">Deactivated</option>
            </NativeSelect>
          </Field>
          <Field label="Last active">
            <NativeSelect
              value={activity}
              onChange={(e) => {
                const [kind, days] = e.target.value.split(":");
                change({
                  active_within_days: kind === "active" ? Number(days) : undefined,
                  inactive_for_days: kind === "inactive" ? Number(days) : undefined,
                });
              }}
            >
              <option value="">Any time</option>
              {activityOptions.map((value) => (
                <option key={value} value={value}>
                  {activityLabel(value)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Tag">
            <NativeSelect
              value={filters.tag ?? ""}
              onChange={(e) => change({ tag: e.target.value || undefined })}
            >
              <option value="">Any tag</option>
              {tagOptions.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
        {filtered ? (
          <Button
            variant="ghost"
            className="w-fit"
            onClick={() =>
              change({
                search: undefined,
                role: undefined,
                status: undefined,
                tag: undefined,
                active_within_days: undefined,
                inactive_for_days: undefined,
              })
            }
          >
            Clear filters
          </Button>
        ) : null}
      </div>

      {selected.size > 0 ? (
        <section
          aria-label="Bulk actions"
          className="mt-4 flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">{selected.size} selected</p>
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Map())}>
              Clear selection
            </Button>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-40 flex-1">
                <Field label="Tag">
                  <Input value={tag} maxLength={40} onChange={(e) => setTag(e.target.value)} />
                </Field>
              </div>
              <Button
                variant="outline"
                disabled={!tag.trim() || bulk.isPending}
                onClick={() => bulk.mutate("add")}
              >
                Add tag
              </Button>
              <Button
                variant="outline"
                disabled={!tag.trim() || bulk.isPending}
                onClick={() => bulk.mutate("remove")}
              >
                Remove tag
              </Button>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-40 flex-1">
                <Field label="Course">
                  <NativeSelect value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                    <option value="">
                      {coursesQuery.isError ? "Couldn't load courses" : "Choose a course"}
                    </option>
                    {coursesQuery.data?.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              </div>
              <Button disabled={!courseId || bulk.isPending} onClick={() => bulk.mutate("enrol")}>
                Enrol
              </Button>
            </div>
          </div>
        </section>
      ) : null}

      {skipped.length > 0 ? (
        <div role="status" className="mt-4 rounded-xl border border-border bg-card p-4 text-sm">
          <p className="font-medium">Skipped {skipped.length}</p>
          <ul className="mt-1 list-disc pl-5 text-muted-foreground">
            {skipped.map((line) => (
              <li key={line} className="break-words">
                {line}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-4">
        <DataTable
          columns={columns}
          rows={usersQuery.data?.items ?? []}
          rowKey={(u) => u.id}
          pageSize={PAGE_SIZE}
          searchable={false}
          loading={usersQuery.isLoading}
          error={usersQuery.isError}
          errorMessage={errorText(usersQuery.error)}
          onRetry={() => usersQuery.refetch()}
          server={{
            total: usersQuery.data?.total ?? 0,
            page,
            onPage: setPage,
            onSearch: () => {},
            onFilter: () => {},
          }}
          selection={{
            selected: new Set(selected.keys()),
            label: (u) => `Select ${u.display_name}`,
            onChange: (rows, checked) =>
              setSelected((current) => {
                const next = new Map(current);
                for (const u of rows) {
                  if (checked) next.set(u.id, u.display_name);
                  else next.delete(u.id);
                }
                return next;
              }),
          }}
          emptyTitle="No users"
          emptyDescription={filtered ? "No one matches these filters." : undefined}
          actions={(u) => (
            <Button
              variant="outline"
              size="sm"
              disabled={!canManage(u)}
              title={
                u.id === actor?.id
                  ? "You can't change your own account"
                  : canManage(u)
                    ? undefined
                    : "Only a super admin can manage this account"
              }
              aria-label={`${u.is_active ? "Deactivate" : "Activate"} ${u.display_name}`}
              onClick={() => setPending({ user: u, patch: { is_active: !u.is_active } })}
            >
              {u.is_active ? "Deactivate" : "Activate"}
            </Button>
          )}
        />
      </div>

      <Dialog open={segmentName !== null} onOpenChange={(open) => !open && setSegmentName(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save segment</DialogTitle>
            <DialogDescription>Saves the current filters.</DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (segmentName?.trim()) saveSegment.mutate(segmentName.trim());
            }}
          >
            <Field label="Name">
              <Input
                required
                maxLength={80}
                value={segmentName ?? ""}
                onChange={(e) => setSegmentName(e.target.value)}
              />
            </Field>
            <DialogFooter>
              <Button type="submit" disabled={!segmentName?.trim() || saveSegment.isPending}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title={
          !pending
            ? ""
            : "role" in pending.patch
              ? `Make ${roleLabel(pending.patch.role)}?`
              : deactivating
                ? "Deactivate account?"
                : "Reactivate account?"
        }
        description={
          pending
            ? `${pending.user.display_name} (${pending.user.email}). ${
                deactivating ? "Their sessions end. " : ""
              }Logged to the audit trail.`
            : undefined
        }
        confirmLabel={
          pending && "role" in pending.patch ? "Change role" : deactivating ? "Deactivate" : "Activate"
        }
        destructive={Boolean(deactivating)}
        pending={mutation.isPending}
        onConfirm={() => pending && mutation.mutate(pending)}
      />
    </PageContainer>
  );
}
