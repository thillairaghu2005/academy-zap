"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Briefcase } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { PageContainer } from "@/components/shared/page-container";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Field, NativeSelect } from "@/components/instructor/fields";
import {
  WORK_TYPES,
  type Resource,
  type SubmissionKind,
  type Task,
  type TaskDetail,
  type UploadedFile,
} from "@/lib/contracts/internships";
import {
  addCheckin,
  getMyCompletion,
  getMyEvaluations,
  getMyResourceFileUrl,
  getMyWorkFileUrl,
  getTask,
  getWorkspace,
  listMyCheckins,
  listMyInternships,
  listMyResources,
  moveTask,
  replyToMyCheckin,
  saveSelfReview,
  submitTask,
  uploadTaskFile,
} from "@/lib/fixtures/services/internships";

import {
  card,
  CheckinThread,
  DownloadButton,
  FileField,
  Form,
  formatDay,
  Heading,
  label,
  Load,
  readScores,
  RubricFields,
  ScoreList,
  str,
  TabLinks,
  Tag,
  useAct,
  useActorQuery,
} from "./shared";

/** Shows the pages only to an intern of this program; the role alone says nothing. */
export function WorkspaceShell({ programId, children }: { programId: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const query = useActorQuery(["mine"], listMyInternships);
  const base = `/internship/${programId}`;
  const current = pathname.startsWith(`${base}/tasks`) ? `${base}/tasks` : pathname;
  return (
    <PageContainer>
      <Load query={query}>
        {(placements) => {
          const placement = placements.find((p) => p.program_id === programId);
          if (!placement) {
            return (
              <EmptyState
                icon={Briefcase}
                title="Not your internship"
                description="This workspace is for interns of this program."
                action={<Button asChild><Link href="/internships/applications">My applications</Link></Button>}
              />
            );
          }
          return (
            <>
              <p className="no-print mb-2 break-words text-small text-muted-foreground">
                {placement.title} · {placement.role}
              </p>
              <TabLinks
                name="Internship"
                current={current}
                tabs={[
                  [base, "Overview"],
                  [`${base}/tasks`, "Tasks"],
                  [`${base}/resources`, "Resources"],
                  [`${base}/checkins`, "Check-ins"],
                  [`${base}/feedback`, "Feedback"],
                  [`${base}/certificate`, "Certificate"],
                ]}
              />
              {children}
            </>
          );
        }}
      </Load>
    </PageContainer>
  );
}

function TaskCard({ programId, task, actions }: { programId: string; task: Task; actions?: React.ReactNode }) {
  return (
    <li className={card}>
      <Link href={`/internship/${programId}/tasks/${task.id}`} className="block break-words font-medium underline-offset-2 hover:underline">
        {task.title}
      </Link>
      <p className="mt-1 text-small text-muted-foreground">
        Due {formatDay(task.due_on)} · week {task.week}
        {task.milestone ? ` · ${task.milestone}` : ""}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Tag>{label(task.priority)} priority</Tag>
        {task.overdue ? <Tag>Overdue</Tag> : null}
        {task.changes_requested ? <Tag>Changes requested</Tag> : null}
        {task.required ? null : <Tag>Optional</Tag>}
      </div>
      {actions}
    </li>
  );
}

export function WorkspaceHome({ programId }: { programId: string }) {
  const query = useActorQuery(["workspace", programId], (actor) => getWorkspace(actor, programId));
  return (
    <Load query={query}>
      {(ws) => {
        const open = ws.tasks.filter((t) => t.status === "todo" || t.status === "in_progress");
        return (
          <div className="flex flex-col gap-6">
            <Heading
              title={`Week ${ws.week}`}
              sub={`${ws.weekly_hours} h a week · ends ${formatDay(ws.ends_on)} · mentor: ${ws.mentors.map((m) => m.display_name).join(", ") || "not assigned"}`}
            />
            <section className={card}>
              <h2 className="font-medium">Progress to completion</h2>
              <Progress value={ws.progress.percent} aria-label="Tasks approved" className="my-2" />
              <p className="text-small text-muted-foreground">
                {ws.progress.tasks_done} of {ws.progress.tasks_total} tasks approved · check-ins: {ws.progress.checkins}
                {ws.progress.overdue ? ` · ${ws.progress.overdue} overdue` : ""}
              </p>
            </section>
            {ws.announcements.length ? (
              <section>
                <h2 className="mb-2 font-display text-h3">Announcements</h2>
                <ul className="flex flex-col gap-2">
                  {ws.announcements.map((a) => (
                    <li key={a.id} className={card}>
                      <h3 className="break-words font-medium">{a.title}</h3>
                      <p className="whitespace-pre-wrap break-words text-sm">{a.body}</p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            <section>
              <h2 className="mb-2 font-display text-h3">Up next</h2>
              {open.length ? (
                <ul className="grid gap-3 md:grid-cols-2">
                  {open.slice(0, 4).map((t) => <TaskCard key={t.id} programId={programId} task={t} />)}
                </ul>
              ) : (
                <p className="text-muted-foreground">Nothing to do right now.</p>
              )}
            </section>
            {ws.milestones.length ? (
              <section>
                <h2 className="mb-2 font-display text-h3">Milestones</h2>
                <ol className="list-decimal pl-5 text-sm">
                  {ws.milestones.map((m) => <li key={m}>{m}</li>)}
                </ol>
              </section>
            ) : null}
          </div>
        );
      }}
    </Load>
  );
}

const COLUMNS = ["todo", "in_progress", "in_review", "done"] as const;

export function TaskBoard({ programId }: { programId: string }) {
  const query = useActorQuery(["workspace", programId], (actor) => getWorkspace(actor, programId));
  const { act, pending } = useAct();
  const [filter, setFilter] = React.useState("");
  return (
    <Load query={query}>
      {(ws) => {
        const tasks = ws.tasks.filter(
          (t) => !filter || filter === `week:${t.week}` || filter === `milestone:${t.milestone}`,
        );
        const weeks = [...new Set(ws.tasks.map((t) => t.week))].sort((a, b) => a - b);
        const milestones = [...new Set(ws.tasks.map((t) => t.milestone).filter(Boolean))];
        return (
          <>
            <Heading
              title="Tasks"
              action={
                <Field label="Show">
                  <NativeSelect value={filter} onChange={(e) => setFilter(e.target.value)}>
                    <option value="">All tasks</option>
                    {weeks.map((w) => <option key={w} value={`week:${w}`}>Week {w}</option>)}
                    {milestones.map((m) => <option key={m} value={`milestone:${m}`}>{m}</option>)}
                  </NativeSelect>
                </Field>
              }
            />
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              {COLUMNS.map((status) => {
                const column = tasks.filter((t) => t.status === status);
                return (
                  <section key={status} aria-label={label(status)} className="min-w-0">
                    <h2 className="mb-2 font-medium">{label(status)} ({column.length})</h2>
                    <ul className="flex flex-col gap-2">
                      {column.map((task) => {
                        const next = status === "todo" ? "in_progress" : status === "in_progress" ? "todo" : null;
                        return (
                          <TaskCard
                            key={task.id}
                            programId={programId}
                            task={task}
                            actions={
                              next ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="mt-3"
                                  disabled={pending}
                                  aria-label={`${next === "todo" ? "Move back" : "Start"}: ${task.title}`}
                                  onClick={() => act((actor) => moveTask(actor, programId, task.id, next), "Task moved.")}
                                >
                                  {next === "todo" ? "Move back" : "Start"}
                                </Button>
                              ) : null
                            }
                          />
                        );
                      })}
                    </ul>
                    {column.length ? null : <p className="text-small text-muted-foreground">No tasks.</p>}
                  </section>
                );
              })}
            </div>
          </>
        );
      }}
    </Load>
  );
}

function SubmitForm({ programId, task }: { programId: string; task: TaskDetail }) {
  const { act, pending } = useAct();
  const [kind, setKind] = React.useState<SubmissionKind>("repo");
  const [file, setFile] = React.useState<UploadedFile | null>(null);
  const [error, setError] = React.useState("");
  const link = kind === "repo" || kind === "url";
  return (
    <Form
      onSubmit={(data, form) => {
        if (kind === "file" && !file) return setError("Upload a file first.");
        setError("");
        act(
          (actor) =>
            submitTask(actor, programId, task.id, {
              kind,
              url: link ? str(data, "url") : undefined,
              text: str(data, "text") || undefined,
              ...(kind === "file" ? file : {}),
            }),
          "Submitted for review.",
          () => form.reset(),
        );
      }}
    >
      <Field label="What are you submitting?">
        <NativeSelect value={kind} onChange={(e) => { setKind(e.target.value as SubmissionKind); setFile(null); }}>
          {(["repo", "url", "file", "writeup"] as const).map((k) => <option key={k} value={k}>{label(k)}</option>)}
        </NativeSelect>
      </Field>
      {link ? (
        <Field label="Link">
          <Input type="url" name="url" required maxLength={500} placeholder="https://" />
        </Field>
      ) : null}
      {kind === "file" ? (
        <FileField
          label="File (PDF, ZIP, PNG, JPEG or text, up to 20 MB)"
          accept={WORK_TYPES.join(",")}
          upload={(f, progress) => uploadTaskFile(programId, task.id, f, progress)}
          onUploaded={setFile}
        />
      ) : null}
      <Field label={kind === "writeup" ? "Write-up" : "Notes (optional)"}>
        <Textarea name="text" rows={kind === "writeup" ? 8 : 3} required={kind === "writeup"} maxLength={10000} />
      </Field>
      {error ? <p role="alert" className="text-small font-medium text-destructive">{error}</p> : null}
      <Button type="submit" disabled={pending} className="self-start">Submit for review</Button>
    </Form>
  );
}

function ResourceItem({ programId, resource }: { programId: string; resource: Resource }) {
  return (
    <li className={card}>
      <h3 className="break-words font-medium">{resource.title}</h3>
      <div className="mt-1 flex flex-wrap gap-1.5">
        <Tag>{label(resource.kind)}</Tag>
        {resource.pinned ? <Tag>Pinned</Tag> : null}
      </div>
      {resource.body ? <p className="mt-2 whitespace-pre-wrap break-words text-sm">{resource.body}</p> : null}
      <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
        {resource.url ? (
          <Button asChild variant="outline" size="sm">
            <a href={resource.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${resource.title}`}>Open</a>
          </Button>
        ) : null}
        {resource.course_id ? (
          <Button asChild variant="outline" size="sm">
            <Link href={`/courses/${resource.course_id}`} aria-label={`Go to course: ${resource.title}`}>Go to course</Link>
          </Button>
        ) : null}
        {resource.file_name ? (
          <DownloadButton get={(actor) => getMyResourceFileUrl(actor, programId, resource.id)}>
            Download {resource.file_name}
          </DownloadButton>
        ) : null}
      </div>
    </li>
  );
}

export function TaskDetailView({ programId, taskId }: { programId: string; taskId: string }) {
  const query = useActorQuery(["task", taskId], (actor) => getTask(actor, programId, taskId));
  const resources = useActorQuery(["resources", programId], (actor) => listMyResources(actor, programId));
  const { act, pending } = useAct();
  return (
    <Load query={query}>
      {(task) => {
        const open = task.status === "todo" || task.status === "in_progress";
        const related = resources.data?.filter((r) => r.week === task.week && r.kind !== "announcement") ?? [];
        return (
          <div className="flex max-w-3xl flex-col gap-6">
            <div>
              <Heading title={task.title} sub={`Due ${formatDay(task.due_on)} · week ${task.week}`} />
              <div className="flex flex-wrap items-center gap-1.5">
                <Tag>{label(task.status)}</Tag>
                <Tag>{label(task.priority)} priority</Tag>
                {task.overdue ? <Tag>Overdue</Tag> : null}
                {task.status === "todo" ? (
                  <Button size="sm" variant="outline" disabled={pending} onClick={() => act((a) => moveTask(a, programId, task.id, "in_progress"), "Task started.")}>
                    Start
                  </Button>
                ) : null}
              </div>
            </div>
            <p className="whitespace-pre-wrap break-words">{task.brief}</p>
            {task.acceptance.length ? (
              <section>
                <h2 className="mb-1 font-display text-h3">Acceptance criteria</h2>
                <ul className="list-disc pl-5 text-sm">{task.acceptance.map((a) => <li key={a}>{a}</li>)}</ul>
              </section>
            ) : null}
            {task.links.length || related.length ? (
              <section>
                <h2 className="mb-2 font-display text-h3">Resources</h2>
                <ul className="flex flex-col gap-2">
                  {task.links.map((l) => (
                    <li key={l.url}>
                      <a href={l.url} target="_blank" rel="noopener noreferrer" className="break-words text-sm underline">{l.title}</a>
                    </li>
                  ))}
                  {related.map((r) => <ResourceItem key={r.id} programId={programId} resource={r} />)}
                </ul>
              </section>
            ) : null}
            {task.auto_check ? (
              <section className={card}>
                <h2 className="font-medium">Automatic check</h2>
                <p className="text-sm">
                  {task.auto_check.passed ? "Passed" : "Not passed yet"}
                  {task.auto_check.best_score === null ? "" : ` · best run ${task.auto_check.best_score}%`}
                </p>
                <Button asChild variant="outline" size="sm" className="mt-2">
                  <Link href={`/judge/${task.problem_id}`}>Open the problem</Link>
                </Button>
              </section>
            ) : null}
            <section>
              <h2 className="mb-2 font-display text-h3">Your submissions</h2>
              {task.submissions.length ? (
                <ul className="flex flex-col gap-3">
                  {task.submissions.map((s) => (
                    <li key={s.id} className={card}>
                      <p className="text-small text-muted-foreground">
                        {label(s.kind)} · {formatDay(s.created_at)} · {s.decision ? label(s.decision) : "Waiting for review"}
                      </p>
                      {s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-all text-sm underline">{s.url}</a> : null}
                      {s.text ? <p className="whitespace-pre-wrap break-words text-sm">{s.text}</p> : null}
                      {s.file_name ? (
                        <DownloadButton get={(a) => getMyWorkFileUrl(a, programId, task.id, s.id)}>Download {s.file_name}</DownloadButton>
                      ) : null}
                      {s.feedback ? (
                        <p className="mt-2 whitespace-pre-wrap break-words border-t border-border pt-2 text-sm">
                          <span className="font-medium">{s.reviewer_name}:</span> {s.feedback}
                        </p>
                      ) : null}
                      <ScoreList scores={s.scores} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">Nothing submitted yet.</p>
              )}
            </section>
            {open ? (
              <section>
                <h2 className="mb-2 font-display text-h3">Submit your work</h2>
                <SubmitForm programId={programId} task={task} />
              </section>
            ) : null}
          </div>
        );
      }}
    </Load>
  );
}

export function WorkspaceResources({ programId }: { programId: string }) {
  const query = useActorQuery(["resources", programId], (actor) => listMyResources(actor, programId));
  return (
    <>
      <Heading title="Resources" />
      <Load query={query}>
        {(resources) => {
          if (!resources.length) return <EmptyState title="No resources yet" description="Your mentor shares them here." />;
          const pinned = resources.filter((r) => r.pinned);
          const rest = resources.filter((r) => !r.pinned);
          const groups: [string, Resource[]][] = [
            ...(pinned.length ? [["Pinned", pinned] as [string, Resource[]]] : []),
            ...[...new Set(rest.map((r) => r.week))]
              .sort((a, b) => b - a)
              .map((w) => [`Week ${w}`, rest.filter((r) => r.week === w)] as [string, Resource[]]),
          ];
          return (
            <div className="flex max-w-3xl flex-col gap-6">
              {groups.map(([title, items]) => (
                <section key={title}>
                  <h2 className="mb-2 font-display text-h3">{title}</h2>
                  <ul className="flex flex-col gap-2">
                    {items.map((r) => <ResourceItem key={r.id} programId={programId} resource={r} />)}
                  </ul>
                </section>
              ))}
            </div>
          );
        }}
      </Load>
    </>
  );
}

export function WorkspaceCheckins({ programId }: { programId: string }) {
  const query = useActorQuery(["checkins", programId], (actor) => listMyCheckins(actor, programId));
  const { act, pending } = useAct();
  return (
    <div className="max-w-3xl">
      <Heading title="Check-ins" sub="One a week. It is also your attendance record." />
      <Form
        className={`${card} mb-6`}
        onSubmit={(data, form) =>
          act(
            (actor) => addCheckin(actor, programId, { done: str(data, "done"), next: str(data, "next"), blockers: str(data, "blockers") }),
            "Check-in sent.",
            () => form.reset(),
          )
        }
      >
        <Field label="What I did"><Textarea name="done" required maxLength={5000} /></Field>
        <Field label="What’s next"><Textarea name="next" required maxLength={5000} /></Field>
        <Field label="Blockers (optional)"><Textarea name="blockers" maxLength={5000} /></Field>
        <Button type="submit" disabled={pending} className="self-start">Send check-in</Button>
      </Form>
      <Load query={query}>
        {(checkins) =>
          checkins.length ? (
            <div className="flex flex-col gap-3">
              {checkins.map((c) => (
                <CheckinThread
                  key={c.id}
                  checkin={c}
                  pending={pending}
                  onReply={(body, done) => act((a) => replyToMyCheckin(a, programId, c.id, body), "Reply sent.", done)}
                />
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground">No check-ins yet.</p>
          )
        }
      </Load>
    </div>
  );
}

export function WorkspaceFeedback({ programId }: { programId: string }) {
  const query = useActorQuery(["evaluations", programId], (actor) => getMyEvaluations(actor, programId));
  const { act, pending } = useAct();
  return (
    <div className="max-w-3xl">
      <Heading title="Feedback" />
      <Load query={query}>
        {({ rubric, items }) => {
          const self = items.find((i) => i.kind === "self");
          return (
            <div className="flex flex-col gap-6">
              {(["midterm", "final"] as const).map((kind) => {
                const item = items.find((i) => i.kind === kind);
                return (
                  <section key={kind} className={card}>
                    <h2 className="font-medium">{label(kind)} evaluation</h2>
                    {item ? (
                      <>
                        <p className="text-small text-muted-foreground">
                          {item.score_pct}% · {item.author_name} · {formatDay(item.updated_at)}
                        </p>
                        <ScoreList scores={item.scores} />
                        <p className="mt-2 whitespace-pre-wrap break-words text-sm">{item.comment}</p>
                      </>
                    ) : (
                      <p className="text-small text-muted-foreground">Not evaluated yet.</p>
                    )}
                  </section>
                );
              })}
              <section>
                <h2 className="mb-2 font-display text-h3">Self-review</h2>
                <Form
                  key={self?.updated_at ?? "new"}
                  onSubmit={(data) =>
                    act(
                      (a) => saveSelfReview(a, programId, { scores: readScores(data, rubric), comment: str(data, "comment") }),
                      "Self-review saved.",
                    )
                  }
                >
                  <RubricFields rubric={rubric} values={self?.scores} required />
                  <Field label="Comment"><Textarea name="comment" defaultValue={self?.comment} maxLength={5000} /></Field>
                  <Button type="submit" disabled={pending} className="self-start">Save self-review</Button>
                </Form>
              </section>
            </div>
          );
        }}
      </Load>
    </div>
  );
}

export function WorkspaceCertificate({ programId }: { programId: string }) {
  const query = useActorQuery(["completion", programId], (actor) => getMyCompletion(actor, programId));
  return (
    <div className="max-w-3xl">
      <Load query={query}>
        {(done) =>
          done.certificate ? (
            <>
              <div className="no-print">
                <Heading
                  title="Certificate"
                  sub={`Issued ${formatDay(done.certificate.issued_at)}${done.certificate.status === "verified" ? "" : ` · ${done.certificate.status}`}`}
                  action={
                    <div className="flex flex-wrap gap-2">
                      <Button onClick={() => window.print()}>Print letter</Button>
                      <Button asChild variant="outline">
                        <Link href={`/rank/verify/${encodeURIComponent(done.certificate.credential_id)}`}>Verify</Link>
                      </Button>
                    </div>
                  }
                />
              </div>
              <article aria-label="Completion letter" className={`${card} flex flex-col gap-4 sm:p-8`}>
                <p className="font-display text-h3">Zapsters</p>
                <h2 className="font-display text-h2">Internship completion letter</h2>
                <p>{formatDay(done.certificate.issued_at)}</p>
                <p className="break-words">
                  This is to certify that <strong>{done.intern_name}</strong> completed the internship
                  “{done.program_title}” as {done.role}, from {formatDay(done.starts_on)} to {formatDay(done.ends_on)}
                  {done.final_score === null ? "" : `, with a final evaluation score of ${done.final_score}%`}.
                </p>
                <p className="break-all text-small text-muted-foreground">
                  Credential ID {done.certificate.credential_id}. Verify at /rank/verify/{done.certificate.credential_id}
                </p>
              </article>
            </>
          ) : (
            <>
              <Heading title="Certificate" sub="Issued automatically when every rule below is met." />
              <ul className="flex flex-col gap-2">
                {done.requirements.map((r) => (
                  <li key={r.key} className={`${card} flex flex-wrap justify-between gap-2`}>
                    <span>{r.label} <span className="text-muted-foreground">({r.detail})</span></span>
                    <Tag>{r.met ? "Met" : "Not yet"}</Tag>
                  </li>
                ))}
              </ul>
            </>
          )
        }
      </Load>
    </div>
  );
}
