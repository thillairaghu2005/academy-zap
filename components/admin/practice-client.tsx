"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { ErrorState } from "@/components/shared/error-state";
import { PageContainer } from "@/components/shared/page-container";
import { SkeletonLines } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiErrorMessage } from "@/lib/api/client";
import {
  deleteInterview,
  deleteMentor,
  listAdminInterviews,
  listAdminMentors,
  saveInterview,
  saveMentor,
} from "@/lib/fixtures/services/practice";

interface Field {
  name: string;
  label: string;
  /** `list` is comma separated, `lines` is one entry per line. */
  type?: "number" | "long" | "list" | "lines";
  required?: boolean;
  min?: number;
  max?: number;
}

type Row = { id: string; published: boolean } & Record<string, unknown>;

const MENTOR_FIELDS: Field[] = [
  { name: "name", label: "Name", required: true },
  { name: "role", label: "Role" },
  { name: "company", label: "Company" },
  { name: "years_experience", label: "Years of experience", type: "number", min: 0, max: 80 },
  { name: "bio", label: "Bio", type: "long" },
  { name: "skills", label: "Skills (comma separated)", type: "list" },
  { name: "languages", label: "Languages (comma separated)", type: "list" },
  { name: "office_hours", label: "Office hours" },
];

const INTERVIEW_FIELDS: Field[] = [
  { name: "title", label: "Title", required: true },
  { name: "description", label: "Description", type: "long" },
  { name: "duration_minutes", label: "Duration (minutes)", type: "number", required: true, min: 5, max: 240 },
  { name: "format", label: "Format" },
  { name: "questions", label: "Practice questions (one per line)", type: "lines" },
];

const toText = (field: Field, value: unknown) =>
  Array.isArray(value)
    ? value.join(field.type === "lines" ? "\n" : ", ")
    : String(value ?? "");

function toValue(field: Field, text: string): unknown {
  if (field.type === "number") return Number(text || 0);
  if (field.type === "list" || field.type === "lines") {
    return text.split(field.type === "lines" ? "\n" : ",").map((s) => s.trim()).filter(Boolean);
  }
  return text;
}

function Editor({
  kind,
  noun,
  fields,
  load,
  save,
  remove,
}: {
  kind: string;
  noun: string;
  fields: Field[];
  load: () => Promise<Row[]>;
  save: (id: string | null, input: Record<string, unknown>) => Promise<unknown>;
  remove: (id: string) => Promise<void>;
}) {
  const queryClient = useQueryClient();
  const rows = useQuery({ queryKey: ["admin", kind], queryFn: load });
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<Record<string, string>>({});
  const [published, setPublished] = React.useState(false);
  const [deleting, setDeleting] = React.useState<Row | null>(null);

  const reset = () => {
    setEditingId(null);
    setForm({});
    setPublished(false);
  };
  const done = (message: string) => {
    toast.success(message);
    void queryClient.invalidateQueries({ queryKey: ["admin", kind] });
    void queryClient.invalidateQueries({ queryKey: [kind] });
  };
  const onError = (error: Error) => toast.error(apiErrorMessage(error));
  const saving = useMutation({
    mutationFn: () =>
      save(editingId, {
        ...Object.fromEntries(fields.map((f) => [f.name, toValue(f, form[f.name] ?? "")])),
        published,
      }),
    onSuccess: () => {
      done("Saved.");
      reset();
    },
    onError,
  });
  const removing = useMutation({
    mutationFn: (id: string) => remove(id),
    onSuccess: (_data, id) => {
      done("Deleted.");
      if (id === editingId) reset();
      setDeleting(null);
    },
    onError,
  });
  const title = (row: Row) => String(row.name ?? row.title);

  if (rows.isError) return <ErrorState message={apiErrorMessage(rows.error)} onRetry={() => rows.refetch()} />;
  if (!rows.data) return <SkeletonLines count={4} />;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <ul className="divide-y divide-border">
        {rows.data.length === 0 ? <li className="py-3 text-sm text-muted-foreground">Nothing yet.</li> : null}
        {rows.data.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center gap-3 py-2">
            <span className="min-w-0 flex-1 truncate font-medium">{title(row)}</span>
            <span className="text-xs text-muted-foreground">{row.published ? "Published" : "Draft"}</span>
            <Button
              variant="outline"
              onClick={() => {
                setEditingId(row.id);
                setForm(Object.fromEntries(fields.map((f) => [f.name, toText(f, row[f.name])])));
                setPublished(row.published);
              }}
            >
              Edit
            </Button>
            <Button variant="outline" onClick={() => setDeleting(row)}>Delete</Button>
          </li>
        ))}
      </ul>

      <Card>
        <CardContent className="p-5">
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              saving.mutate();
            }}
          >
            <h2 className="font-display text-h3">{editingId ? `Edit ${noun}` : `New ${noun}`}</h2>
            {fields.map((field) => {
              const id = `${kind}-${field.name}`;
              const props = {
                id,
                required: field.required,
                value: form[field.name] ?? "",
                onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                  setForm((current) => ({ ...current, [field.name]: event.target.value })),
              };
              return (
                <div key={field.name} className="grid gap-2">
                  <Label htmlFor={id}>{field.label}</Label>
                  {field.type === "long" || field.type === "lines" ? (
                    <Textarea rows={4} {...props} />
                  ) : (
                    <Input type={field.type === "number" ? "number" : "text"} min={field.min} max={field.max} {...props} />
                  )}
                </div>
              );
            })}
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" className="size-4" checked={published} onChange={(e) => setPublished(e.target.checked)} />
              Published
            </label>
            <div className="flex gap-3">
              <Button type="submit" disabled={saving.isPending}>Save</Button>
              {editingId ? <Button type="button" variant="outline" onClick={reset}>Cancel</Button> : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${noun}?`}
        description={deleting ? `"${title(deleting)}" will be removed.` : ""}
        confirmLabel="Delete"
        destructive
        onConfirm={() => deleting && removing.mutate(deleting.id)}
      />
    </div>
  );
}

export function PracticeAdmin() {
  return (
    <PageContainer>
      <h1 className="font-display text-h1">Mentors and interviews</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Challenges are the published judge problems; edit them under Problems.
      </p>
      <h2 className="mb-4 mt-8 font-display text-h2">Mentors</h2>
      <Editor
        kind="mentors"
        noun="mentor"
        fields={MENTOR_FIELDS}
        load={listAdminMentors as unknown as () => Promise<Row[]>}
        save={saveMentor as unknown as (id: string | null, input: Record<string, unknown>) => Promise<unknown>}
        remove={deleteMentor}
      />
      <h2 className="mb-4 mt-12 font-display text-h2">Interview practice</h2>
      <Editor
        kind="interviews"
        noun="practice set"
        fields={INTERVIEW_FIELDS}
        load={listAdminInterviews as unknown as () => Promise<Row[]>}
        save={saveInterview as unknown as (id: string | null, input: Record<string, unknown>) => Promise<unknown>}
        remove={deleteInterview}
      />
    </PageContainer>
  );
}
