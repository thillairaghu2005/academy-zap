"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import { usePublishedCourses } from "@/components/admin/customer-shared";
import { Checkbox, Field, NativeSelect } from "@/components/instructor/fields";
import { EmptyState } from "@/components/shared/empty-state";
import { PageContainer } from "@/components/shared/page-container";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Criterion, Program, ProgramInput } from "@/lib/contracts/internships";
import { listProblems } from "@/lib/data/judge-facade";
import {
  duplicateProgram,
  getProgram,
  listInterns,
  listPrograms,
  listStaffMembers,
  saveProgram,
} from "@/lib/fixtures/services/internships";

import {
  card,
  Form,
  formatDay,
  Heading,
  label,
  lines,
  Load,
  str,
  TabLinks,
  Tag,
  useAct,
  useActorQuery,
} from "./shared";

export const rubricText = (rubric: Criterion[]) => rubric.map((r) => `${r.name}: ${r.max}`).join("\n");
export const parseRubric = (text: string): Criterion[] =>
  lines(text).map((line) => {
    const [name = "", max] = line.split(/:(?=[^:]*$)/);
    return { name: name.trim(), max: Number(max) > 0 ? Number(max) : 10 };
  });

/** The editable part of a program; the API rejects the read-only counters. */
function toInput({ id: _i, applicant_count: _a, intern_count: _n, ...input }: Program): ProgramInput {
  return input;
}

export function useProgram(programId: string) {
  return useActorQuery(["program", programId], (actor) => getProgram(actor, programId));
}

/** Title and section links shared by one program's admin pages. */
export function ProgramPage({
  programId,
  section,
  children,
}: {
  programId: string;
  section: "" | "applications" | "interns" | "tasks" | "resources" | "completion";
  children: (program: Program) => React.ReactNode;
}) {
  const query = useProgram(programId);
  const base = `/admin/internships/${programId}`;
  return (
    <PageContainer>
      <Load query={query}>
        {(program) => (
          <>
            <Heading title={program.title} sub={`${program.role} · ${label(program.status)}`} />
            <TabLinks
              name="Program"
              current={section ? `${base}/${section}` : base}
              tabs={[
                [base, "Details"],
                [`${base}/applications`, "Applications"],
                [`${base}/interns`, "Interns"],
                [`${base}/tasks`, "Tasks"],
                [`${base}/resources`, "Resources"],
                [`${base}/completion`, "Completion"],
              ]}
            />
            {children(program)}
          </>
        )}
      </Load>
    </PageContainer>
  );
}

export function ProgramsClient() {
  const router = useRouter();
  const query = useActorQuery(["programs"], listPrograms);
  const { act, pending } = useAct();
  const [copying, setCopying] = React.useState<Program | null>(null);
  return (
    <PageContainer>
      <Heading
        title="Internships"
        action={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline"><Link href="/admin/internships/review">Review queue</Link></Button>
            <Button asChild><Link href="/admin/internships/new">New program</Link></Button>
          </div>
        }
      />
      <Load query={query}>
        {(programs) =>
          programs.length === 0 ? (
            <EmptyState title="No programs yet" description="Create one to start taking applications." />
          ) : (
            <ul className="flex flex-col gap-3">
              {programs.map((p) => (
                <li key={p.id} className={`${card} flex flex-wrap items-center gap-3`}>
                  <div className="min-w-0 flex-1 basis-60">
                    <h2 className="break-words font-medium">{p.title}</h2>
                    <p className="text-small text-muted-foreground">
                      {p.role} · {formatDay(p.starts_on)} to {formatDay(p.ends_on)} · {p.applicant_count} applications ·{" "}
                      {p.intern_count} of {p.seats} seats filled
                    </p>
                  </div>
                  <Tag>{label(p.status)}</Tag>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/admin/internships/${p.id}`} aria-label={`Edit ${p.title}`}>Edit</Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/admin/internships/${p.id}/applications`} aria-label={`Applications for ${p.title}`}>Applications</Link>
                  </Button>
                  <Button variant="outline" size="sm" aria-label={`Duplicate ${p.title}`} onClick={() => setCopying(p)}>
                    Duplicate
                  </Button>
                </li>
              ))}
            </ul>
          )
        }
      </Load>
      <Dialog open={copying !== null} onOpenChange={(open) => !open && setCopying(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Duplicate program</DialogTitle></DialogHeader>
          {copying ? (
            <Form
              onSubmit={(data) => {
                let id = "";
                act(
                  async (actor) => {
                    id = (await duplicateProgram(actor, copying.id, {
                      title: str(data, "title"),
                      starts_on: str(data, "starts_on"),
                      ends_on: str(data, "ends_on"),
                    })).id;
                  },
                  "Program duplicated as a draft.",
                  () => router.push(`/admin/internships/${id}`),
                );
              }}
            >
              <Field label="Title"><Input name="title" required maxLength={200} defaultValue={`${copying.title} (copy)`} /></Field>
              <Field label="Starts on"><Input name="starts_on" type="date" required /></Field>
              <Field label="Ends on"><Input name="ends_on" type="date" required /></Field>
              <Button type="submit" disabled={pending}>Duplicate</Button>
            </Form>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}

function ProgramForm({ program }: { program?: Program }) {
  const router = useRouter();
  const { act, pending } = useAct();
  const staff = useActorQuery(["staff"], listStaffMembers);
  const problems = useQuery({ queryKey: ["problems"], queryFn: listProblems });
  const input = program ? toInput(program) : null;
  return (
    <Form
      className="max-w-2xl"
      onSubmit={(data) => {
        const next: ProgramInput = {
          course_ids: [],
          min_checkins: 4,
          min_final_score: 60,
          ...input,
          title: str(data, "title"),
          role: str(data, "role"),
          summary: str(data, "summary"),
          description: str(data, "description"),
          weekly_hours: Number(str(data, "weekly_hours")),
          starts_on: str(data, "starts_on"),
          ends_on: str(data, "ends_on"),
          apply_by: str(data, "apply_by") || null,
          seats: Number(str(data, "seats")),
          stipend: str(data, "stipend") || null,
          skills: str(data, "skills").split(",").map((s) => s.trim()).filter(Boolean),
          milestones: lines(str(data, "milestones")),
          mentor_ids: data.getAll("mentor").map(String),
          screening_problem_id: str(data, "screening_problem_id") || null,
          screening_brief: str(data, "screening_brief"),
          status: str(data, "status") as ProgramInput["status"],
          rubric: parseRubric(str(data, "rubric")),
        };
        let id = "";
        act(
          async (actor) => {
            id = (await saveProgram(actor, next, program?.id)).id;
          },
          "Program saved.",
          () => {
            if (!program) router.push(`/admin/internships/${id}`);
          },
        );
      }}
    >
      <Field label="Title"><Input name="title" required maxLength={200} defaultValue={input?.title} /></Field>
      <Field label="Role"><Input name="role" required maxLength={200} defaultValue={input?.role} /></Field>
      <Field label="Status">
        <NativeSelect name="status" defaultValue={input?.status ?? "draft"}>
          {["draft", "open", "closed"].map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </NativeSelect>
      </Field>
      <Field label="Summary"><Input name="summary" maxLength={500} defaultValue={input?.summary} /></Field>
      <Field label="Description"><Textarea name="description" rows={5} maxLength={10000} defaultValue={input?.description} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Starts on"><Input name="starts_on" type="date" required defaultValue={input?.starts_on} /></Field>
        <Field label="Ends on"><Input name="ends_on" type="date" required defaultValue={input?.ends_on} /></Field>
        <Field label="Apply by (optional)"><Input name="apply_by" type="date" defaultValue={input?.apply_by ?? ""} /></Field>
        <Field label="Seats"><Input name="seats" type="number" min={1} required defaultValue={input?.seats ?? 5} /></Field>
        <Field label="Weekly hours"><Input name="weekly_hours" type="number" min={1} max={80} required defaultValue={input?.weekly_hours ?? 20} /></Field>
        <Field label="Stipend (empty means unpaid)"><Input name="stipend" maxLength={200} defaultValue={input?.stipend ?? ""} /></Field>
      </div>
      <Field label="Skills, separated by commas"><Input name="skills" defaultValue={input?.skills.join(", ")} /></Field>
      <Field label="Milestones, one per line"><Textarea name="milestones" defaultValue={input?.milestones.join("\n")} /></Field>
      <fieldset>
        <legend className="text-small font-medium">Mentors</legend>
        <Load query={staff}>
          {(members) => (
            <div className="grid sm:grid-cols-2">
              {members.map((m) => (
                <Checkbox key={m.id} name="mentor" value={m.id} label={m.display_name} defaultChecked={input?.mentor_ids.includes(m.id)} />
              ))}
            </div>
          )}
        </Load>
      </fieldset>
      <Load query={problems}>
        {(items) => (
          <Field label="Screening problem (optional)">
            <NativeSelect name="screening_problem_id" defaultValue={input?.screening_problem_id ?? ""}>
              <option value="">None</option>
              {items.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </NativeSelect>
          </Field>
        )}
      </Load>
      <Field label="Screening brief"><Textarea name="screening_brief" maxLength={5000} defaultValue={input?.screening_brief} /></Field>
      <Field label="Evaluation rubric, one “Name: max score” per line">
        <Textarea name="rubric" required defaultValue={rubricText(input?.rubric ?? [{ name: "Code quality", max: 10 }, { name: "Communication", max: 10 }])} />
      </Field>
      <Button type="submit" disabled={pending || !problems.data || !staff.data} className="self-start">
        Save program
      </Button>
    </Form>
  );
}

export function NewProgramClient() {
  return (
    <PageContainer>
      <Heading title="New program" />
      <ProgramForm />
    </PageContainer>
  );
}

export function EditProgramClient({ programId }: { programId: string }) {
  return (
    <ProgramPage programId={programId} section="">
      {(program) => <ProgramForm program={program} />}
    </ProgramPage>
  );
}

function CompletionForm({ program }: { program: Program }) {
  const { act, pending } = useAct();
  const courses = usePublishedCourses();
  const interns = useActorQuery(["interns", program.id], (actor) => listInterns(actor, program.id));
  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <Form
        onSubmit={(data) =>
          act(
            (actor) =>
              saveProgram(
                actor,
                {
                  ...toInput(program),
                  min_checkins: Number(str(data, "min_checkins")),
                  min_final_score: Number(str(data, "min_final_score")),
                  course_ids: data.getAll("course").map(String),
                },
                program.id,
              ),
            "Completion rules saved.",
          )
        }
      >
        <p className="text-sm text-muted-foreground">
          Every required task must be approved. The certificate issues itself when all rules are met.
        </p>
        <Field label="Minimum check-ins"><Input name="min_checkins" type="number" min={0} required defaultValue={program.min_checkins} /></Field>
        <Field label="Minimum final evaluation score (%)">
          <Input name="min_final_score" type="number" min={0} max={100} required defaultValue={program.min_final_score} />
        </Field>
        <fieldset>
          <legend className="text-small font-medium">Courses that must be finished</legend>
          <Load query={courses}>
            {(items) => (
              <div className="grid sm:grid-cols-2">
                {items.map((c) => (
                  <Checkbox key={c.id} name="course" value={c.id} label={c.title} defaultChecked={program.course_ids.includes(c.id)} />
                ))}
              </div>
            )}
          </Load>
        </fieldset>
        <Button type="submit" disabled={pending || !courses.data} className="self-start">Save rules</Button>
      </Form>
      <section>
        <h2 className="mb-2 font-display text-h3">Certificates</h2>
        <Load query={interns}>
          {(rows) =>
            rows.length ? (
              <ul className="flex flex-col gap-2">
                {rows.map((row) => (
                  <li key={row.application_id} className={`${card} flex flex-wrap justify-between gap-2`}>
                    <span className="break-words">{row.intern.display_name}</span>
                    {row.certificate_id ? (
                      <Link href={`/rank/verify/${encodeURIComponent(row.certificate_id)}`} className="underline">Issued</Link>
                    ) : (
                      <span className="text-muted-foreground">Not yet</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">No interns yet.</p>
            )
          }
        </Load>
      </section>
    </div>
  );
}

export function CompletionClient({ programId }: { programId: string }) {
  return (
    <ProgramPage programId={programId} section="completion">
      {(program) => <CompletionForm program={program} />}
    </ProgramPage>
  );
}
