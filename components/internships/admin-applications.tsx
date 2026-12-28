"use client";

import * as React from "react";

import { Field, NativeSelect } from "@/components/instructor/fields";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  APPLICATION_STAGES,
  type StaffApplication,
  type StaffStage,
} from "@/lib/contracts/internships";
import {
  addApplicationNote,
  bulkMoveApplications,
  getResumeUrl,
  listApplications,
  updateApplication,
} from "@/lib/fixtures/services/internships";

import { ProgramPage } from "./admin-programs";
import { DownloadButton, Form, formatDay, label, Load, str, useAct, useActorQuery } from "./shared";

const STAFF_STAGES = APPLICATION_STAGES.filter((s): s is StaffStage => s !== "accepted");

function ApplicationPanel({ application: a }: { application: StaffApplication }) {
  const { act, pending } = useAct();
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <p className="break-all text-sm text-muted-foreground">{a.applicant.email} · applied {formatDay(a.applied_at)}</p>
      {a.note ? <p className="whitespace-pre-wrap break-words text-sm">{a.note}</p> : null}
      <ul className="text-sm">
        {a.links.map((l) => (
          <li key={l}><a href={l} target="_blank" rel="noopener noreferrer" className="break-all underline">{l}</a></li>
        ))}
      </ul>
      <div><DownloadButton get={(actor) => getResumeUrl(actor, a.id)}>Résumé</DownloadButton></div>
      <Form
        key={a.updated_at}
        onSubmit={(data) =>
          act(
            (actor) =>
              updateApplication(actor, a.id, {
                ...(a.stage === "accepted" ? {} : { stage: str(data, "stage") as StaffStage }),
                rating: str(data, "rating") ? Number(str(data, "rating")) : null,
                next_step: str(data, "next_step"),
                // Noon UTC: a bare date is read as server-local midnight and moves back a day on each save.
                next_step_at: str(data, "next_step_at") ? `${str(data, "next_step_at")}T12:00:00Z` : null,
                group: str(data, "group"),
              }),
            "Application saved.",
          )
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Stage">
            <NativeSelect name="stage" defaultValue={a.stage} disabled={a.stage === "accepted"}>
              {APPLICATION_STAGES.filter((s) => s !== "accepted" || a.stage === "accepted").map((s) => (
                <option key={s} value={s}>{label(s)}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Rating (1 to 5)"><Input name="rating" type="number" min={1} max={5} defaultValue={a.rating ?? ""} /></Field>
          <Field label="Next step (applicant sees this)"><Input name="next_step" maxLength={500} defaultValue={a.next_step} /></Field>
          <Field label="Date"><Input name="next_step_at" type="date" defaultValue={a.next_step_at?.slice(0, 10) ?? ""} /></Field>
          <Field label="Group"><Input name="group" maxLength={100} defaultValue={a.group} /></Field>
        </div>
        <Button type="submit" disabled={pending} className="self-start">Save</Button>
      </Form>
      <section>
        <h3 className="text-small font-medium">Staff notes</h3>
        <ul className="my-1 flex flex-col gap-1 text-sm">
          {a.notes.map((n) => (
            <li key={`${n.created_at}${n.body}`} className="break-words"><span className="font-medium">{n.author_name}:</span> {n.body}</li>
          ))}
        </ul>
        <Form
          onSubmit={(data, form) =>
            act((actor) => addApplicationNote(actor, a.id, str(data, "body")), "Note added.", () => form.reset())
          }
        >
          <Textarea name="body" required maxLength={5000} aria-label="New note" />
          <Button type="submit" variant="outline" disabled={pending} className="self-start">Add note</Button>
        </Form>
      </section>
    </div>
  );
}

function Pipeline({ programId }: { programId: string }) {
  const query = useActorQuery(["applications", "staff", programId], (actor) => listApplications(actor, programId));
  const { act, pending } = useAct();
  const [chosen, setChosen] = React.useState<string[]>([]);
  const [target, setTarget] = React.useState<StaffStage>("shortlisted");
  const [openId, setOpenId] = React.useState<string | null>(null);
  return (
    <Load query={query}>
      {(applications) => {
        const open = applications.find((a) => a.id === openId);
        if (!applications.length) return <EmptyState title="No applications yet" />;
        return (
          <>
            <div className="mb-4 flex flex-wrap items-end gap-2">
              <p className="min-h-11 content-center text-sm" role="status">{chosen.length} selected</p>
              <Field label="Move to">
                <NativeSelect value={target} onChange={(e) => setTarget(e.target.value as StaffStage)}>
                  {STAFF_STAGES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                </NativeSelect>
              </Field>
              <Button
                variant="outline"
                disabled={pending || !chosen.length}
                onClick={() =>
                  act((actor) => bulkMoveApplications(actor, programId, chosen, target), "Applications moved.", () => setChosen([]))
                }
              >
                Move selected
              </Button>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {APPLICATION_STAGES.map((stage) => {
                const column = applications.filter((a) => a.stage === stage);
                return (
                  <section key={stage} aria-label={label(stage)} className="min-w-0">
                    <h2 className="mb-2 font-medium">{label(stage)} ({column.length})</h2>
                    <ul className="flex flex-col gap-2">
                      {column.map((a) => (
                        <li key={a.id} className="rounded-lg border border-border bg-card p-3">
                          <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
                            <input
                              type="checkbox"
                              className="size-5 shrink-0 accent-primary"
                              disabled={stage === "accepted"}
                              checked={chosen.includes(a.id)}
                              onChange={(e) =>
                                setChosen(e.target.checked ? [...chosen, a.id] : chosen.filter((id) => id !== a.id))
                              }
                            />
                            <span className="min-w-0 break-words">{a.applicant.display_name}</span>
                          </label>
                          <p className="mb-2 text-small text-muted-foreground">
                            Screening {a.screening_score === null ? "none" : `${a.screening_score}%`} · rating {a.rating ?? "none"}
                          </p>
                          <Button variant="outline" size="sm" aria-label={`Open ${a.applicant.display_name}`} onClick={() => setOpenId(a.id)}>
                            Open
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
            <Dialog open={Boolean(open)} onOpenChange={(o) => !o && setOpenId(null)}>
              <DialogContent className="sm:max-w-2xl">
                <DialogHeader><DialogTitle>{open?.applicant.display_name}</DialogTitle></DialogHeader>
                {open ? <ApplicationPanel application={open} /> : null}
              </DialogContent>
            </Dialog>
          </>
        );
      }}
    </Load>
  );
}

export function ApplicationsClient({ programId }: { programId: string }) {
  return (
    <ProgramPage programId={programId} section="applications">
      {() => <Pipeline programId={programId} />}
    </ProgramPage>
  );
}
