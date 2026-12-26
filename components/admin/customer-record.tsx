"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, X } from "lucide-react";
import { toast } from "sonner";

import type { PasswordLink } from "@/lib/contracts/customers";
import { isAdminRole } from "@/lib/contracts/session";
import {
  addStaffNote,
  bulkTagUsers,
  createPasswordLink,
  getCustomer,
  grantAccess,
  revokeAccess,
} from "@/lib/fixtures/services/customers";
import { formatDate, formatDateTime } from "@/lib/format-admin";
import { useSession } from "@/components/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { ErrorState } from "@/components/shared/error-state";
import { PageContainer } from "@/components/shared/page-container";
import { SkeletonCard } from "@/components/shared/skeletons";
import { TicketStatusBadge } from "@/components/support/support-badges";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { CopyLink, errorText, usePublishedCourses } from "@/components/admin/customer-shared";
import { RoleBadge } from "@/components/admin/status-badges";
import { Field, NativeSelect } from "@/components/instructor/fields";

const linkClass = "inline-flex min-h-11 items-center font-medium underline underline-offset-4";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">{children}</CardContent>
    </Card>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="text-muted-foreground">{children}</p>
);

export function CustomerRecordClient({ userId }: { userId: string }) {
  const { user: actor } = useSession();
  const queryClient = useQueryClient();
  const [tag, setTag] = React.useState("");
  const [note, setNote] = React.useState("");
  const [courseId, setCourseId] = React.useState("");
  const [expires, setExpires] = React.useState("");
  const [revoking, setRevoking] = React.useState<{ id: string; name: string } | null>(null);
  const [link, setLink] = React.useState<PasswordLink | null>(null);
  const coursesQuery = usePublishedCourses();

  const query = useQuery({
    queryKey: ["admin-customer", userId],
    queryFn: () => getCustomer(userId, actor!),
    enabled: Boolean(actor),
  });

  /** Every write: run it, then reload the record and the list. */
  const action = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-customer", userId] });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-user-tags"] });
    },
    onError: (error) => toast.error(errorText(error)),
  });

  const back = (
    <Link href="/admin/users" className={`${linkClass} w-fit gap-1.5 text-sm`}>
      <ArrowLeft className="size-4" />
      Users
    </Link>
  );

  if (query.isError || !query.data) {
    return (
      <PageContainer>
        {back}
        {query.isError ? (
          <ErrorState
            title="Couldn't load this customer"
            message={errorText(query.error)}
            onRetry={() => query.refetch()}
          />
        ) : (
          <div role="status" aria-label="Loading customer" className="flex flex-col gap-3">
            <SkeletonCard className="h-24" />
            <SkeletonCard className="h-48" />
          </div>
        )}
      </PageContainer>
    );
  }

  const { user, enrollments, entitlements, certificates, tickets, notes } = query.data;
  // The backend enforces this; disabling the forms just says so up front.
  const locked = actor?.role !== "super_admin" && isAdminRole(user.role);
  const courseName = (id: string) =>
    coursesQuery.data?.find((c) => c.id === id)?.title ??
    enrollments.find((e) => e.course_id === id)?.course_title ??
    id;

  return (
    <PageContainer>
      {back}
      <div className="mt-2 flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="break-words font-display text-h1">{user.display_name}</h1>
          <RoleBadge role={user.role} />
        </div>
        <p className="break-all text-sm">{user.email}</p>
        <p className="text-sm text-muted-foreground">
          {user.is_active ? "Active" : "Deactivated"} · Joined {formatDate(user.created_at)} · Last
          active {user.last_active_at ? formatDate(user.last_active_at) : "never"}
        </p>
        {locked ? (
          <p className="text-sm text-muted-foreground">
            Only a super admin can change this account.
          </p>
        ) : null}
      </div>

      <fieldset disabled={locked || action.isPending} className="mt-6 min-w-0">
        <legend className="sr-only">Customer details</legend>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {!user.has_password && user.is_active ? (
            <Section title="Set-password link">
              <p>This account has no password yet. Copy a one-time link and send it to them.</p>
              {link ? (
                <>
                  <CopyLink url={link.url} label="set-password link" />
                  <Empty>Expires {formatDateTime(link.expires_at)}. Shown only now.</Empty>
                </>
              ) : (
                <Button
                  className="w-fit"
                  onClick={() =>
                    action.mutate(async () => setLink(await createPasswordLink(userId, actor!)))
                  }
                >
                  Create link
                </Button>
              )}
            </Section>
          ) : null}

          <Section title="Tags">
            {user.tags.length ? (
              <ul className="flex flex-wrap gap-2">
                {user.tags.map((value) => (
                  <li key={value}>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Remove tag ${value}`}
                      onClick={() =>
                        action.mutate(() =>
                          bulkTagUsers({ user_ids: [userId], remove: [value] }, actor!),
                        )
                      }
                    >
                      {value}
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No tags.</Empty>
            )}
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!tag.trim()) return;
                action.mutate(async () => {
                  await bulkTagUsers({ user_ids: [userId], add: [tag.trim()] }, actor!);
                  setTag("");
                });
              }}
            >
              <div className="flex-1">
                <Field label="New tag">
                  <Input value={tag} maxLength={40} onChange={(e) => setTag(e.target.value)} />
                </Field>
              </div>
              <Button type="submit" variant="outline">
                Add
              </Button>
            </form>
          </Section>

          <Section title="Course access">
            {entitlements.length ? (
              <ul className="divide-y divide-border">
                {entitlements.map((item) => (
                  <li key={item.product_id} className="flex items-center gap-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-medium">{courseName(item.product_id)}</p>
                      <p className="text-muted-foreground">
                        {item.active ? "Granted" : "Revoked"} · {formatDate(item.granted_at)}
                        {item.expires_at ? ` · expires ${formatDate(item.expires_at)}` : ""}
                      </p>
                    </div>
                    {item.active ? (
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Revoke ${courseName(item.product_id)}`}
                        onClick={() =>
                          setRevoking({ id: item.product_id, name: courseName(item.product_id) })
                        }
                      >
                        Revoke
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No access granted.</Empty>
            )}
            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                action.mutate(async () => {
                  await grantAccess(
                    userId,
                    {
                      product_id: courseId,
                      kind: "course",
                      // End of the chosen day, in the admin's time zone.
                      expires_at: expires ? new Date(`${expires}T23:59:59`).toISOString() : null,
                    },
                    actor!,
                  );
                  toast.success("Access granted.");
                  setCourseId("");
                  setExpires("");
                });
              }}
            >
              <Field label="Course">
                <NativeSelect required value={courseId} onChange={(e) => setCourseId(e.target.value)}>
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
              <Field label="Expires (optional)">
                <Input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
              </Field>
              <Button type="submit" className="w-fit">
                Grant access
              </Button>
            </form>
          </Section>

          <Section title="Enrolments">
            {enrollments.length ? (
              <ul className="flex flex-col gap-4">
                {enrollments.map((item) => (
                  <li key={item.course_id} className="flex flex-col gap-1.5">
                    <p className="break-words font-medium">{item.course_title}</p>
                    <Progress
                      value={item.progress_pct}
                      aria-label={`Progress in ${item.course_title}`}
                    />
                    <p className="text-muted-foreground">
                      {Math.round(item.progress_pct)}% · {item.completed_lessons} of{" "}
                      {item.total_lessons} lessons · {item.status} · since{" "}
                      {formatDate(item.enrolled_at)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Not enrolled in any course.</Empty>
            )}
          </Section>

          <Section title="Certificates">
            {certificates.length ? (
              <ul>
                {certificates.map((item) => (
                  <li key={item.credential_id}>
                    <Link href={`/rank/verify/${item.credential_id}`} className={linkClass}>
                      {item.course_title}
                    </Link>
                    <p className="text-muted-foreground">
                      {formatDate(item.issued_at)} · {item.status}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No certificates.</Empty>
            )}
          </Section>

          <Section title="Support tickets">
            {tickets.length ? (
              <ul className="divide-y divide-border">
                {tickets.map((ticket) => (
                  <li key={ticket.id} className="flex items-center justify-between gap-3">
                    <Link
                      href={`/admin/support/${ticket.id}`}
                      className={`${linkClass} min-w-0 break-words`}
                    >
                      {ticket.subject}
                    </Link>
                    <TicketStatusBadge status={ticket.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No tickets.</Empty>
            )}
          </Section>

          <Section title="Staff notes">
            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!note.trim()) return;
                action.mutate(async () => {
                  await addStaffNote(userId, note.trim(), actor!);
                  setNote("");
                });
              }}
            >
              <Field label="New note (staff only)">
                <Textarea
                  rows={3}
                  required
                  maxLength={4000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </Field>
              <Button type="submit" variant="outline" className="w-fit">
                Add note
              </Button>
            </form>
            {notes.length ? (
              <ul className="divide-y divide-border">
                {notes.map((item) => (
                  <li key={item.id} className="py-2">
                    <p className="whitespace-pre-wrap break-words">{item.body}</p>
                    <p className="text-muted-foreground">
                      {item.author_name} · {formatDateTime(item.created_at)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No notes yet.</Empty>
            )}
          </Section>
        </div>
      </fieldset>

      <ConfirmDialog
        open={revoking !== null}
        onOpenChange={(open) => !open && setRevoking(null)}
        title="Revoke access?"
        description={`${user.display_name} loses access to ${revoking?.name}.`}
        confirmLabel="Revoke"
        pending={action.isPending}
        onConfirm={() =>
          action.mutate(async () => {
            await revokeAccess(userId, revoking!.id, actor!);
            setRevoking(null);
          })
        }
      />
    </PageContainer>
  );
}
