"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, LoaderCircle } from "lucide-react";

import { importUsers } from "@/lib/fixtures/services/customers";
import { useSession } from "@/components/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageContainer } from "@/components/shared/page-container";
import { CopyLink, errorText, usePublishedCourses } from "@/components/admin/customer-shared";
import { Field, NativeSelect } from "@/components/instructor/fields";

const STATUS = { created: "Created", existing: "Already existed", error: "Failed" };

export function UserImportClient() {
  const { user: actor } = useSession();
  const queryClient = useQueryClient();
  const [file, setFile] = React.useState<File | null>(null);
  const [courseId, setCourseId] = React.useState("");
  const coursesQuery = usePublishedCourses();

  const run = useMutation({
    mutationFn: async () =>
      importUsers({ csv: await file!.text(), course_id: courseId || null }, actor!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-user-tags"] });
    },
  });

  const rows = run.data?.rows;

  return (
    <PageContainer narrow>
      <Link
        href="/admin/users"
        className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-medium underline underline-offset-4"
      >
        <ArrowLeft className="size-4" />
        Users
      </Link>
      <h1 className="mt-2 font-display text-h1">Import users</h1>
      <p id="csv-help" className="mt-1 text-sm text-muted-foreground">
        CSV with a header row: <code>email</code>, and optionally <code>name</code> and{" "}
        <code>tags</code> (separate tags with <code>;</code>). Up to 500 rows.
      </p>

      <form
        className="mt-6 flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (file) run.mutate();
        }}
      >
        <Field label="CSV file">
          <Input
            type="file"
            accept=".csv,text/csv"
            required
            aria-describedby="csv-help"
            className="py-2 text-sm"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </Field>
        <Field label="Enrol in course (optional)">
          <NativeSelect value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">
              {coursesQuery.isError ? "Couldn't load courses" : "No course"}
            </option>
            {coursesQuery.data?.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </NativeSelect>
        </Field>
        {run.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {errorText(run.error)}
          </p>
        ) : null}
        <Button type="submit" className="w-fit" disabled={!file || run.isPending}>
          {run.isPending ? <LoaderCircle className="animate-spin" /> : null}
          Import
        </Button>
      </form>

      {rows ? (
        <section className="mt-6" aria-labelledby="results">
          <div role="status">
          <h2 id="results" className="font-display text-h3">
            {rows.filter((r) => r.status === "created").length} created,{" "}
            {rows.filter((r) => r.status === "existing").length} existing,{" "}
            {rows.filter((r) => r.status === "error").length} failed
          </h2>
          </div>
          {rows.some((r) => r.password_link) ? (
            <p className="mt-1 text-sm text-muted-foreground">
              Copy the set-password links now. They are shown only once.
            </p>
          ) : null}
          {rows.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">The file has no data rows.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card">
              {rows.map((row) => (
                <li key={row.line} className="flex flex-col gap-2 p-4 text-sm">
                  <p className="break-all">
                    <span className="text-muted-foreground">Line {row.line} · </span>
                    {row.user_id ? (
                      <Link
                        href={`/admin/users/${row.user_id}`}
                        className="font-medium underline underline-offset-4"
                      >
                        {row.email}
                      </Link>
                    ) : (
                      <span className="font-medium">{row.email || "(no email)"}</span>
                    )}
                    <span className={row.status === "error" ? "text-destructive" : undefined}>
                      {" "}
                      · {STATUS[row.status]}
                    </span>
                  </p>
                  {row.detail ? <p className="text-muted-foreground">{row.detail}</p> : null}
                  {row.password_link ? (
                    <CopyLink
                      url={row.password_link.url}
                      label={`set-password link for ${row.email}`}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </PageContainer>
  );
}
