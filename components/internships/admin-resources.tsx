"use client";

import * as React from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { usePublishedCourses } from "@/components/admin/customer-shared";
import { Checkbox, Field, NativeSelect } from "@/components/instructor/fields";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  WORK_TYPES,
  type Resource,
  type ResourceInput,
  type ResourceKind,
  type UploadedFile,
} from "@/lib/contracts/internships";
import {
  deleteResource,
  getResourceFileUrl,
  listInterns,
  listResources,
  saveResource,
  uploadResourceFile,
} from "@/lib/fixtures/services/internships";

import { ProgramPage } from "./admin-programs";
import { card, DownloadButton, FileField, Form, label, Load, str, Tag, useAct, useActorQuery } from "./shared";

const KINDS: ResourceKind[] = ["doc", "file", "link", "recording", "course", "announcement"];

function ResourceForm({ programId, resource, onSaved }: { programId: string; resource?: Resource; onSaved: () => void }) {
  const { act, pending } = useAct();
  const courses = usePublishedCourses();
  const interns = useActorQuery(["interns", programId], (actor) => listInterns(actor, programId));
  const [kind, setKind] = React.useState<ResourceKind>(resource?.kind ?? "link");
  const [file, setFile] = React.useState<UploadedFile | null>(null);
  const [error, setError] = React.useState("");
  const rows = interns.data ?? [];
  const groups = [...new Set([...rows.map((r) => r.group), resource?.group ?? ""].filter(Boolean))];
  const audience = resource?.application_id ? `i:${resource.application_id}` : resource?.group ? `g:${resource.group}` : "";
  const needsUrl = kind === "link" || kind === "recording";
  return (
    <Form
      onSubmit={(data) => {
        if (kind === "file" && !file && !resource?.file_name) return setError("Upload a file first.");
        setError("");
        const to = str(data, "audience");
        const input: ResourceInput = {
          title: str(data, "title"),
          kind,
          body: str(data, "body"),
          url: str(data, "url") || null,
          ...(kind === "file" ? file : {}),
          course_id: kind === "course" ? str(data, "course_id") : null,
          week: Number(str(data, "week")),
          visible_from_week: str(data, "visible_from_week") ? Number(str(data, "visible_from_week")) : null,
          pinned: data.has("pinned"),
          published: data.has("published"),
          application_id: to.startsWith("i:") ? to.slice(2) : null,
          group: to.startsWith("g:") ? to.slice(2) : "",
        };
        act((actor) => saveResource(actor, programId, input, resource?.id), "Resource saved.", onSaved);
      }}
    >
      <Field label="Title"><Input name="title" required maxLength={200} defaultValue={resource?.title} /></Field>
      <Field label="Type">
        <NativeSelect value={kind} onChange={(e) => setKind(e.target.value as ResourceKind)}>
          {KINDS.map((k) => <option key={k} value={k}>{label(k)}</option>)}
        </NativeSelect>
      </Field>
      <Field label="Text"><Textarea name="body" rows={4} maxLength={10000} defaultValue={resource?.body} /></Field>
      {kind !== "file" && kind !== "course" ? (
        <Field label={needsUrl ? "Link" : "Link (optional)"}>
          <Input type="url" name="url" required={needsUrl} maxLength={500} defaultValue={resource?.url ?? ""} />
        </Field>
      ) : null}
      {kind === "file" ? (
        <FileField
          label={resource?.file_name ? `Replace ${resource.file_name} (optional)` : "File (up to 20 MB)"}
          accept={WORK_TYPES.join(",")}
          upload={(f, progress) => uploadResourceFile(programId, f, progress)}
          onUploaded={setFile}
        />
      ) : null}
      {kind === "course" && courses.data ? (
        <Field label="Course">
          <NativeSelect name="course_id" required defaultValue={resource?.course_id ?? ""}>
            <option value="">Choose a course</option>
            {courses.data.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </NativeSelect>
        </Field>
      ) : null}
      {interns.data ? (
        <Field label="Who sees it">
          <NativeSelect name="audience" defaultValue={audience}>
            <option value="">Whole cohort</option>
            {groups.map((g) => <option key={g} value={`g:${g}`}>Group: {g}</option>)}
            {rows.map((r) => <option key={r.application_id} value={`i:${r.application_id}`}>{r.intern.display_name}</option>)}
          </NativeSelect>
        </Field>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Week"><Input name="week" type="number" min={1} max={104} required defaultValue={resource?.week ?? 1} /></Field>
        <Field label="Show from week (optional)">
          <Input name="visible_from_week" type="number" min={1} max={104} defaultValue={resource?.visible_from_week ?? ""} />
        </Field>
      </div>
      <Checkbox name="pinned" label="Pinned" defaultChecked={resource?.pinned} />
      <Checkbox name="published" label="Published" defaultChecked={resource?.published ?? true} />
      {error ? <p role="alert" className="text-small font-medium text-destructive">{error}</p> : null}
      <Button type="submit" disabled={pending || !interns.data} className="self-start">Save resource</Button>
    </Form>
  );
}

function Library({ programId }: { programId: string }) {
  const query = useActorQuery(["resources", "staff", programId], (actor) => listResources(actor, programId));
  const { act, pending } = useAct();
  const [editing, setEditing] = React.useState<Resource | "new" | null>(null);
  const [deleting, setDeleting] = React.useState<Resource | null>(null);
  return (
    <div className="max-w-3xl">
      <Button variant="outline" className="mb-4" onClick={() => setEditing("new")}>New resource</Button>
      <Load query={query}>
        {(resources) =>
          resources.length ? (
            <ul className="flex flex-col gap-2">
              {resources.map((r) => (
                <li key={r.id} className={`${card} flex flex-wrap items-center gap-2`}>
                  <div className="min-w-0 flex-1 basis-52">
                    <h2 className="break-words font-medium">{r.title}</h2>
                    <p className="text-small text-muted-foreground">
                      {label(r.kind)} · week {r.week}
                      {r.visible_from_week ? ` · shows from week ${r.visible_from_week}` : ""}
                      {r.group ? ` · group ${r.group}` : r.application_id ? " · one intern" : ""}
                    </p>
                  </div>
                  {r.pinned ? <Tag>Pinned</Tag> : null}
                  {r.published ? null : <Tag>Hidden</Tag>}
                  {r.file_name ? <DownloadButton get={(actor) => getResourceFileUrl(actor, r.id)}>Download</DownloadButton> : null}
                  <Button variant="outline" size="sm" aria-label={`Edit ${r.title}`} onClick={() => setEditing(r)}>Edit</Button>
                  <Button variant="outline" size="sm" aria-label={`Delete ${r.title}`} onClick={() => setDeleting(r)}>Delete</Button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No resources yet" />
          )
        }
      </Load>
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader><DialogTitle>{editing === "new" ? "New resource" : "Edit resource"}</DialogTitle></DialogHeader>
          {editing ? (
            <ResourceForm programId={programId} resource={editing === "new" ? undefined : editing} onSaved={() => setEditing(null)} />
          ) : null}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete resource?"
        description={`“${deleting?.title}” is removed for everyone.`}
        confirmLabel="Delete"
        pending={pending}
        onConfirm={() => deleting && act((actor) => deleteResource(actor, deleting.id), "Resource deleted.", () => setDeleting(null))}
      />
    </div>
  );
}

export function ResourcesClient({ programId }: { programId: string }) {
  return (
    <ProgramPage programId={programId} section="resources">
      {() => <Library programId={programId} />}
    </ProgramPage>
  );
}
