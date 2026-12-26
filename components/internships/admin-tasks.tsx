"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Checkbox, Field, NativeSelect } from "@/components/instructor/fields";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { AssignInput, Program, Template, TemplateInput } from "@/lib/contracts/internships";
import { listProblems } from "@/lib/data/judge-facade";
import {
  assignTasks,
  deleteTemplate,
  listInterns,
  listTemplates,
  saveTemplate,
} from "@/lib/fixtures/services/internships";

import { parseRubric, ProgramPage, rubricText } from "./admin-programs";
import { card, Form, label, lines, Load, str, Tag, useAct, useActorQuery } from "./shared";

function TemplateForm({ program, template, onSaved }: { program: Program; template?: Template; onSaved: () => void }) {
  const { act, pending } = useAct();
  const problems = useQuery({ queryKey: ["problems"], queryFn: listProblems });
  return (
    <Form
      onSubmit={(data) => {
        const input: TemplateInput = {
          title: str(data, "title"),
          brief: str(data, "brief"),
          acceptance: lines(str(data, "acceptance")),
          priority: str(data, "priority") as TemplateInput["priority"],
          week: Number(str(data, "week")),
          milestone: str(data, "milestone"),
          due_offset_days: Number(str(data, "due_offset_days")),
          required: data.has("required"),
          problem_id: str(data, "problem_id") || null,
          rubric: str(data, "rubric") ? parseRubric(str(data, "rubric")) : [],
          links: lines(str(data, "links")).map((line) => {
            const [title = "", url] = line.split("|").map((part) => part.trim());
            return { title, url: url ?? title };
          }),
        };
        act((actor) => saveTemplate(actor, program.id, input, template?.id), "Task saved.", onSaved);
      }}
    >
      <Field label="Title"><Input name="title" required maxLength={200} defaultValue={template?.title} /></Field>
      <Field label="Brief"><Textarea name="brief" rows={4} maxLength={10000} defaultValue={template?.brief} /></Field>
      <Field label="Acceptance criteria, one per line"><Textarea name="acceptance" defaultValue={template?.acceptance.join("\n")} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Priority">
          <NativeSelect name="priority" defaultValue={template?.priority ?? "medium"}>
            {["low", "medium", "high"].map((p) => <option key={p} value={p}>{label(p)}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Milestone">
          <NativeSelect name="milestone" defaultValue={template?.milestone ?? ""}>
            <option value="">None</option>
            {program.milestones.map((m) => <option key={m} value={m}>{m}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Week"><Input name="week" type="number" min={1} max={104} required defaultValue={template?.week ?? 1} /></Field>
        <Field label="Due, days after start">
          <Input name="due_offset_days" type="number" min={0} max={730} required defaultValue={template?.due_offset_days ?? 7} />
        </Field>
      </div>
      <Checkbox name="required" label="Required for completion" defaultChecked={template?.required ?? true} />
      <Load query={problems}>
        {(items) => (
          <Field label="Automatic judge check (optional)">
            <NativeSelect name="problem_id" defaultValue={template?.problem_id ?? ""}>
              <option value="">None</option>
              {items.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </NativeSelect>
          </Field>
        )}
      </Load>
      <Field label="Review rubric, one “Name: max score” per line (optional)">
        <Textarea name="rubric" defaultValue={rubricText(template?.rubric ?? [])} />
      </Field>
      <Field label="Resources, one “Title | https://link” per line">
        <Textarea name="links" defaultValue={template?.links.map((l) => `${l.title} | ${l.url}`).join("\n")} />
      </Field>
      <Button type="submit" disabled={pending || !problems.data} className="self-start">Save task</Button>
    </Form>
  );
}

function AssignForm({ programId, templates }: { programId: string; templates: Template[] }) {
  const { act, pending } = useAct();
  const interns = useActorQuery(["interns", programId], (actor) => listInterns(actor, programId));
  const [target, setTarget] = React.useState<"cohort" | "group" | "interns">("cohort");
  const [error, setError] = React.useState("");
  return (
    <Load query={interns}>
      {(rows) => {
        if (!rows.length) return <p className="text-muted-foreground">Assign tasks once someone accepts an offer.</p>;
        const groups = [...new Set(rows.map((r) => r.group).filter(Boolean))];
        return (
          <Form
            className={card}
            onSubmit={(data, form) => {
              const template_ids = data.getAll("template").map(String);
              const ids = data.getAll("intern").map(String);
              if (!template_ids.length) return setError("Choose at least one task.");
              if (target === "interns" && !ids.length) return setError("Choose at least one intern.");
              setError("");
              const input: AssignInput = {
                template_ids,
                start_on: str(data, "start_on") || undefined,
                ...(target === "cohort" ? { cohort: true } : target === "group" ? { group: str(data, "group") } : { application_ids: ids }),
              };
              act((actor) => assignTasks(actor, programId, input), "Tasks assigned.", () => form.reset());
            }}
          >
            <fieldset>
              <legend className="text-small font-medium">Tasks to assign</legend>
              {templates.map((t) => <Checkbox key={t.id} name="template" value={t.id} label={`Week ${t.week}: ${t.title}`} />)}
            </fieldset>
            <Field label="Assign to">
              <NativeSelect value={target} onChange={(e) => setTarget(e.target.value as typeof target)}>
                <option value="cohort">Whole cohort</option>
                {groups.length ? <option value="group">One group</option> : null}
                <option value="interns">Selected interns</option>
              </NativeSelect>
            </Field>
            {target === "group" ? (
              <Field label="Group">
                <NativeSelect name="group">{groups.map((g) => <option key={g} value={g}>{g}</option>)}</NativeSelect>
              </Field>
            ) : null}
            {target === "interns" ? (
              <fieldset>
                <legend className="text-small font-medium">Interns</legend>
                {rows.map((r) => <Checkbox key={r.application_id} name="intern" value={r.application_id} label={r.intern.display_name} />)}
              </fieldset>
            ) : null}
            <Field label="Count due dates from (optional, defaults to the start date)"><Input type="date" name="start_on" /></Field>
            {error ? <p role="alert" className="text-small font-medium text-destructive">{error}</p> : null}
            <Button type="submit" disabled={pending} className="self-start">Assign</Button>
          </Form>
        );
      }}
    </Load>
  );
}

function Library({ program }: { program: Program }) {
  const query = useActorQuery(["templates", program.id], (actor) => listTemplates(actor, program.id));
  const { act, pending } = useAct();
  const [editing, setEditing] = React.useState<Template | "new" | null>(null);
  const [deleting, setDeleting] = React.useState<Template | null>(null);
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <Load query={query}>
        {(templates) => (
          <>
            <section>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-h3">Task library</h2>
                <Button variant="outline" onClick={() => setEditing("new")}>New task</Button>
              </div>
              {templates.length ? (
                <ul className="flex flex-col gap-2">
                  {templates.map((t) => (
                    <li key={t.id} className={`${card} flex flex-wrap items-center gap-2`}>
                      <div className="min-w-0 flex-1 basis-52">
                        <h3 className="break-words font-medium">{t.title}</h3>
                        <p className="text-small text-muted-foreground">Week {t.week} · assigned to {t.assigned_count}</p>
                      </div>
                      {t.required ? null : <Tag>Optional</Tag>}
                      <Button variant="outline" size="sm" aria-label={`Edit ${t.title}`} onClick={() => setEditing(t)}>Edit</Button>
                      <Button variant="outline" size="sm" aria-label={`Delete ${t.title}`} disabled={t.assigned_count > 0} onClick={() => setDeleting(t)}>
                        Delete
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="No tasks yet" />
              )}
            </section>
            {templates.length ? (
              <section>
                <h2 className="mb-3 font-display text-h3">Assign</h2>
                <AssignForm programId={program.id} templates={templates} />
              </section>
            ) : null}
          </>
        )}
      </Load>
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader><DialogTitle>{editing === "new" ? "New task" : "Edit task"}</DialogTitle></DialogHeader>
          {editing ? (
            <TemplateForm program={program} template={editing === "new" ? undefined : editing} onSaved={() => setEditing(null)} />
          ) : null}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete task?"
        description={`“${deleting?.title}” is removed from the library.`}
        confirmLabel="Delete"
        pending={pending}
        onConfirm={() => deleting && act((actor) => deleteTemplate(actor, deleting.id), "Task deleted.", () => setDeleting(null))}
      />
    </div>
  );
}

export function TasksClient({ programId }: { programId: string }) {
  return (
    <ProgramPage programId={programId} section="tasks">
      {(program) => <Library program={program} />}
    </ProgramPage>
  );
}
