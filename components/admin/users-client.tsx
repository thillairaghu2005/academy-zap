"use client";

import * as React from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { SessionRole } from "@/lib/contracts/session";
import { apiErrorMessage } from "@/lib/api/client";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useSession } from "@/components/providers/session-provider";
import { Button } from "@/components/ui/button";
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
  listUsers,
  updateUser,
  USERS_PAGE_SIZE,
  type AdminUser,
  type UserPatch,
} from "@/components/admin/users-api";

const ROLES: { value: SessionRole; label: string }[] = [
  { value: "super_admin", label: "Super Admin" },
  { value: "admin", label: "Administrator" },
  { value: "author", label: "Author" },
  { value: "intern", label: "Intern" },
  { value: "student", label: "Student" },
];

/** Mirrors backend/admin/routes/users.py: an admin manages only these roles. */
const ADMIN_MANAGED: SessionRole[] = ["student", "intern", "author"];

const roleLabel = (role: SessionRole) => ROLES.find((r) => r.value === role)?.label ?? role;

export function AdminUsersClient() {
  const queryClient = useQueryClient();
  const { user: actor } = useSession();

  const [search, setSearch] = React.useState("");
  const [role, setRole] = React.useState("all");
  const [page, setPage] = React.useState(1);
  const [pending, setPending] = React.useState<{ user: AdminUser; patch: UserPatch } | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  const usersQuery = useQuery({
    queryKey: ["admin-users", debouncedSearch, role, page],
    queryFn: () => listUsers({ search: debouncedSearch, role, page }),
    placeholderData: keepPreviousData,
    enabled: Boolean(actor),
  });

  // A role change under a role filter can empty the last page.
  if (page > 1 && !usersQuery.isFetching && usersQuery.data?.items.length === 0) {
    setPage(page - 1);
  }

  const mutation = useMutation({
    mutationFn: ({ user, patch }: { user: AdminUser; patch: UserPatch }) =>
      updateUser(user, patch, actor!),
    onSuccess: (updated, { patch }) => {
      toast.success(
        "role" in patch
          ? `${updated.display_name} is now ${roleLabel(updated.role)}.`
          : `${updated.display_name} ${updated.is_active ? "reactivated" : "deactivated"}.`,
      );
      setPending(null);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (error) => toast.error(apiErrorMessage(error, error.message)),
  });

  const canManage = (user: AdminUser) =>
    user.id !== actor?.id &&
    (actor?.role === "super_admin" || ADMIN_MANAGED.includes(user.role));
  const assignable = ROLES.filter(
    (r) => actor?.role === "super_admin" || ADMIN_MANAGED.includes(r.value),
  );

  const columns: DataTableColumn<AdminUser>[] = [
    {
      key: "name",
      header: "User",
      cell: (u) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{u.display_name}</p>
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
  ];

  const deactivating = pending && "is_active" in pending.patch && !pending.patch.is_active;

  return (
    <PageContainer>
      <div>
        <h1 className="font-display text-h1">Users</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {actor?.role === "super_admin"
            ? "Manage roles and access."
            : "Manage learner and author accounts."}
        </p>
      </div>

      <div className="mt-6">
        <DataTable
          columns={columns}
          rows={usersQuery.data?.items ?? []}
          rowKey={(u) => u.id}
          pageSize={USERS_PAGE_SIZE}
          loading={usersQuery.isLoading}
          error={usersQuery.isError}
          errorMessage={apiErrorMessage(usersQuery.error)}
          onRetry={() => usersQuery.refetch()}
          searchPlaceholder="Search users…"
          filters={[{ id: "role", label: "role", options: ROLES, match: () => true }]}
          server={{
            total: usersQuery.data?.total ?? 0,
            page,
            onPage: setPage,
            onSearch: (value) => {
              setSearch(value);
              setPage(1);
            },
            onFilter: (_, value) => {
              setRole(value);
              setPage(1);
            },
          }}
          emptyTitle="No users"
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
