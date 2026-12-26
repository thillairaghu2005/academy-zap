"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Briefcase } from "lucide-react";

import { useSession } from "@/components/providers/session-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageContainer } from "@/components/shared/page-container";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/instructor/fields";
import type { PublicProgram, UploadedFile } from "@/lib/contracts/internships";
import {
  acceptOffer,
  applyToInternship,
  getInternship,
  getMyResumeUrl,
  listMyApplications,
  listOpenInternships,
  uploadResume,
} from "@/lib/fixtures/services/internships";

import {
  card,
  DownloadButton,
  FileField,
  Form,
  formatDay,
  Heading,
  label,
  lines,
  Load,
  str,
  Tag,
  useAct,
  useActorQuery,
} from "./shared";

const pay = (program: PublicProgram) => program.stipend ?? "Unpaid";

export function InternshipsClient() {
  const { user } = useSession();
  const query = useQuery({ queryKey: ["internships", "public"], queryFn: listOpenInternships });
  return (
    <PageContainer narrow>
      <Heading
        title="Internships"
        sub="Work on real tasks with a mentor."
        action={
          user ? (
            <Button asChild variant="outline">
              <Link href="/internships/applications">My applications</Link>
            </Button>
          ) : undefined
        }
      />
      <Load query={query}>
        {(programs) =>
          programs.length === 0 ? (
            <EmptyState icon={Briefcase} title="No open internships" description="Check back soon." />
          ) : (
            <ul className="flex flex-col gap-3">
              {programs.map((program) => (
                <li key={program.id} className={card}>
                  <h2 className="break-words font-display text-h3">{program.role}</h2>
                  <p className="break-words text-small text-muted-foreground">
                    {program.title} · starts {formatDay(program.starts_on)} · {program.weekly_hours} h a week · {pay(program)}
                  </p>
                  <p className="mt-2 break-words text-sm">{program.summary}</p>
                  <ul aria-label="Skills" className="mt-3 flex flex-wrap gap-1.5">
                    {program.skills.map((skill) => (
                      <li key={skill}>
                        <Tag>{skill}</Tag>
                      </li>
                    ))}
                  </ul>
                  {program.courses.length ? (
                    <p className="mt-2 text-small text-muted-foreground">
                      Prepare with{" "}
                      {program.courses.map((course, i) => (
                        <React.Fragment key={course.id}>
                          {i ? ", " : ""}
                          <Link href={`/courses/${course.id}`} className="underline">{course.title}</Link>
                        </React.Fragment>
                      ))}
                    </p>
                  ) : null}
                  <Button asChild className="mt-4">
                    <Link href={`/internships/${program.id}`} aria-label={`${program.accepting ? "Apply for" : "View"} ${program.role}`}>
                      {program.accepting ? "View and apply" : "View"}
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          )
        }
      </Load>
    </PageContainer>
  );
}

function ApplyForm({ program }: { program: PublicProgram }) {
  const { user } = useSession();
  const mine = useActorQuery(["applications"], listMyApplications);
  const { act, pending } = useAct();
  const [resume, setResume] = React.useState<UploadedFile | null>(null);
  const [error, setError] = React.useState("");

  if (!user) {
    return program.accepting ? (
      <Button asChild>
        <Link href={`/login?next=${encodeURIComponent(`/internships/${program.id}`)}`}>Sign in to apply</Link>
      </Button>
    ) : (
      <p className="text-muted-foreground">Applications are closed.</p>
    );
  }
  return (
    <Load query={mine}>
      {(applications) => {
        const applied = applications.find((a) => a.program_id === program.id);
        if (applied) {
          return (
            <p>
              You have applied ({label(applied.stage).toLowerCase()}).{" "}
              <Link href="/internships/applications" className="underline">See your applications</Link>
            </p>
          );
        }
        if (!program.accepting) return <p className="text-muted-foreground">Applications are closed.</p>;
        return (
          <Form
            onSubmit={(data) => {
              const links = lines(str(data, "links"));
              if (!resume) return setError("Add your résumé first.");
              if (links.length > 5) return setError("Add at most five links.");
              setError("");
              act(
                (actor) => applyToInternship(actor, program.id, { resume_key: resume.file_key, links, note: str(data, "note") }),
                "Application sent.",
              );
            }}
          >
            <FileField
              label="Résumé (PDF, up to 5 MB)"
              accept="application/pdf"
              upload={(file, progress) => uploadResume(program.id, file, progress)}
              onUploaded={setResume}
            />
            <Field label="Links, one per line (up to five)">
              <Textarea name="links" rows={3} placeholder="https://github.com/you" />
            </Field>
            <Field label="Why this internship? (optional)">
              <Textarea name="note" rows={4} maxLength={5000} />
            </Field>
            {error ? <p role="alert" className="text-small font-medium text-destructive">{error}</p> : null}
            <Button type="submit" disabled={pending} className="self-start">Send application</Button>
          </Form>
        );
      }}
    </Load>
  );
}

export function InternshipDetailClient({ programId }: { programId: string }) {
  const query = useQuery({
    queryKey: ["internships", "public", programId],
    queryFn: () => getInternship(programId),
    retry: false,
  });
  return (
    <PageContainer narrow>
      <Load query={query}>
        {(program) => (
          <>
            <Heading title={program.role} sub={program.title} />
            <dl className="mb-6 grid gap-3 text-sm sm:grid-cols-2">
              {[
                ["Dates", `${formatDay(program.starts_on)} to ${formatDay(program.ends_on)}`],
                ["Weekly hours", `${program.weekly_hours}`],
                ["Stipend", pay(program)],
                ["Seats left", `${program.seats_left} of ${program.seats}`],
                ["Apply by", program.apply_by ? formatDay(program.apply_by) : "No deadline"],
                ["Skills", program.skills.join(", ") || "None listed"],
              ].map(([term, value]) => (
                <div key={term} className={card}>
                  <dt className="text-muted-foreground">{term}</dt>
                  <dd className="break-words font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="whitespace-pre-wrap break-words">{program.description}</p>
            {program.milestones.length ? (
              <>
                <h2 className="mt-6 font-display text-h3">What you’ll build</h2>
                <ol className="mt-2 list-decimal pl-5 text-sm">
                  {program.milestones.map((m) => <li key={m}>{m}</li>)}
                </ol>
              </>
            ) : null}
            {program.screening ? (
              <section className="mt-6">
                <h2 className="font-display text-h3">Screening task</h2>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm">{program.screening.brief}</p>
                <Button asChild variant="outline" className="mt-3">
                  <Link href={`/judge/${program.screening.problem_id}`}>Solve {program.screening.title}</Link>
                </Button>
              </section>
            ) : null}
            <section className="mt-8 border-t border-border pt-6">
              <h2 className="mb-4 font-display text-h3">Apply</h2>
              <ApplyForm program={program} />
            </section>
          </>
        )}
      </Load>
    </PageContainer>
  );
}

export function MyApplicationsClient() {
  const { refresh } = useSession();
  const query = useActorQuery(["applications"], listMyApplications);
  const { act, pending } = useAct();
  return (
    <PageContainer narrow>
      <Heading title="My applications" />
      <Load query={query}>
        {(applications) =>
          applications.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title="No applications yet"
              action={<Button asChild><Link href="/internships">Browse internships</Link></Button>}
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {applications.map((a) => (
                <li key={a.id} className={card}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="break-words font-medium">{a.role}</h2>
                      <p className="break-words text-small text-muted-foreground">
                        {a.program_title} · applied {formatDay(a.applied_at)}
                      </p>
                    </div>
                    <Tag>{label(a.stage)}</Tag>
                  </div>
                  {a.next_step ? (
                    <p className="mt-2 break-words text-sm">
                      Next: {a.next_step}
                      {a.next_step_at ? ` (${formatDay(a.next_step_at)})` : ""}
                    </p>
                  ) : null}
                  {a.screening_problem_id ? (
                    <p className="mt-2 text-sm">
                      Screening score: {a.screening_score === null ? "not attempted" : `${a.screening_score}%`} ·{" "}
                      <Link href={`/judge/${a.screening_problem_id}`} className="underline">Open the task</Link>
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {a.stage === "offer" ? (
                      <Button
                        size="sm"
                        disabled={pending}
                        onClick={() =>
                          act(
                            async (actor) => {
                              await acceptOffer(actor, a.id);
                              await refresh();
                            },
                            "Offer accepted. Welcome aboard.",
                          )
                        }
                      >
                        Accept offer
                      </Button>
                    ) : null}
                    {a.stage === "accepted" ? (
                      <Button asChild size="sm"><Link href={`/internship/${a.program_id}`}>Open workspace</Link></Button>
                    ) : null}
                    <DownloadButton get={(actor) => getMyResumeUrl(actor, a.id)}>My résumé</DownloadButton>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Load>
    </PageContainer>
  );
}
