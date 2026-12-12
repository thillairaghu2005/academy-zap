"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ShieldCheck, ShieldOff } from "lucide-react";

import type { SessionUser } from "@/lib/contracts/session";
import { listAdminUsers, setUserRole } from "@/lib/data/demo/admin";
import { useSession } from "@/components/providers/session-provider";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/shared/page-container";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { RoleBadge } from "@/components/admin/status-badges";

export function AdminUsersClient() {
  const queryClient = useQueryClient();
  const { user: actor } = useSession();
  const actorId = actor?.id ?? "";

  const [toggleTarget, setToggleTarget] = React.useState<{
    user: SessionUser;
    to: SessionUser["role"];
  } | null>(null);

  const usersQuery = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => listAdminUsers(),
    enabled: Boolean(actor),
  });

  const roleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: SessionUser["role"] }) =>
      setUserRole(userId, role, actor!),
    onSuccess: (updated) => {
      const roleLabel =
        updated.role === "super_admin"
          ? "a super admin"
          : updated.role === "admin"
            ? "an admin"
            : updated.role === "instructor"
              ? "an instructor"
              : "a learner";
      toast.success(`${updated.display_name} is now ${roleLabel}.`);
      setToggleTarget(null);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const columns: DataTableColumn<SessionUser>[] = [
    {
      key: "name",
      header: "User",
      sortable: true,
      sortValue: (u) => u.display_name,
      cell: (u) => (
        <div className="flex items-center gap-3">
          <div className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-secondary text-caption font-bold text-foreground">
            {u.display_name
              .split(" ")
              .map((n) => n[0])
              .join("")}
          </div>
          <div className="min-w-0">
            <p className="truncate font-medium">{u.display_name}</p>
            <p className="truncate text-xs text-muted-foreground">{u.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      sortable: true,
      sortValue: (u) => u.role,
      cell: (u) => <RoleBadge role={u.role} />,
    },
    {
      key: "id",
      header: "User id",
      cell: (u) => (
        <code className="font-mono text-[11px] text-muted-foreground">
          {u.id.slice(0, 13)}…
        </code>
      ),
    },
  ];

  return (
    <PageContainer>
      <div>
        <h1 className="font-display text-h1">Users</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Directory and role management across learner, instructor, and administrator accounts.
        </p>
      </div>

      <div className="mt-6">
        <DataTable
          columns={columns}
          rows={usersQuery.data ?? []}
          rowKey={(u) => u.id}
          loading={usersQuery.isLoading}
          error={usersQuery.isError}
          errorMessage={
            usersQuery.error instanceof Error
              ? usersQuery.error.message
              : undefined
          }
          onRetry={() => usersQuery.refetch()}
          searchPlaceholder="Search users…"
          searchText={(u) => `${u.display_name} ${u.email} ${u.role}`}
          filters={[
            {
              id: "role",
              label: "role",
              options: [
                { value: "super_admin", label: "Super Admin" },
                { value: "admin", label: "Administrator" },
                { value: "instructor", label: "Instructor" },
                { value: "learner", label: "Learner" },
              ],
              match: (u, value) => u.role === value,
            },
          ]}
          emptyTitle="No users"
          emptyDescription="The user directory is empty."
          actions={(u) => (
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                disabled={!actor || u.id === actorId}
                title={
                  u.id === actorId
                    ? "You can't change your own role"
                    : u.role === "instructor"
                      ? "Set as learner"
                      : "Assign instructor"
                }
                onClick={() =>
                  setToggleTarget({
                    user: u,
                    to: u.role === "instructor" ? "learner" : "instructor",
                  })
                }
              >
                {u.role === "instructor" ? "Demote" : "Make instructor"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={!actor || u.id === actorId}
                title={
                  u.id === actorId
                    ? "You can't change your own role"
                    : u.role === "admin"
                      ? "Revoke admin"
                      : "Grant admin"
                }
                onClick={() =>
                  setToggleTarget({
                    user: u,
                    to: u.role === "admin" ? "learner" : "admin",
                  })
                }
              >
                {u.role === "admin" ? (
                  <ShieldOff className="size-4 text-muted-foreground" />
                ) : (
                  <ShieldCheck className="size-4" />
                )}
                {u.role === "admin" ? "Revoke" : "Make admin"}
              </Button>
            </div>
          )}
        />
      </div>

      <ConfirmDialog
        open={toggleTarget !== null}
        onOpenChange={(open) => !open && setToggleTarget(null)}
        title={
          toggleTarget?.to === "admin"
            ? "Grant admin role?"
            : toggleTarget?.to === "instructor"
              ? "Assign instructor role?"
              : "Set role to learner?"
        }
        description={
          toggleTarget
            ? `${toggleTarget.user.display_name} will become ${
                toggleTarget.to === "admin"
                  ? "an administrator"
                  : toggleTarget.to === "instructor"
                    ? "an instructor"
                    : "a learner"
              }. The change is logged to the audit trail.`
            : undefined
        }
        confirmLabel={
          toggleTarget?.to === "admin"
            ? "Grant admin"
            : toggleTarget?.to === "instructor"
              ? "Make instructor"
              : "Confirm"
        }
        pending={roleMutation.isPending}
        onConfirm={() => {
          if (toggleTarget) {
            roleMutation.mutate({
              userId: toggleTarget.user.id,
              role: toggleTarget.to,
            });
          }
        }}
      />
    </PageContainer>
  );
}
