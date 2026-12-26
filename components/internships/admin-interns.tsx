"use client";

import * as React from "react";
import { ArrowLeft } from "lucide-react";

import { Field } from "@/components/instructor/fields";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { InternDetail, InternRow } from "@/lib/contracts/internships";
import {
  evaluateIntern,
  getIntern,
  listInterns,
  replyToCheckin,
  updateApplication,
} from "@/lib/fixtures/services/internships";

import { ProgramPage } from "./admin-programs";
import {
  card,
  CheckinThread,
  Form,
  formatDay,
  label,
  Load,
  readScores,
  RubricFields,
  ScoreList,
  str,
  Tag,
  useAct,
  useActorQuery,
} from "./shared";

const summary = ({ progress }: InternRow) =>
  `${progress.percent}% of tasks approved · ${progress.overdue} overdue · last check-in ${
    progress.last_checkin_at ? formatDay(progress.last_checkin_at) : "never"
  }`;

function Detail({ intern }: { intern: InternDetail }) {
  const { act, pending } = useAct();
  const { rubric, items } = intern.evaluations;
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div>
        <h2 className="break-words font-display text-h3">{intern.intern.display_name}</h2>
        <p className="break-all text-small text-muted-foreground">{intern.intern.email}</p>
        <p className="text-sm">{summary(intern)}</p>
      </div>
      <Form
        className="flex-row items-end gap-2"
        onSubmit={(data) =>
          act((actor) => updateApplication(actor, intern.application_id, { group: str(data, "group") }), "Group saved.")
        }
      >
        <Field label="Group"><Input name="group" maxLength={100} defaultValue={intern.group} /></Field>
        <Button type="submit" variant="outline" disabled={pending}>Save group</Button>
      </Form>
      <section>
        <h3 className="mb-2 font-medium">Tasks</h3>
        {intern.tasks.length ? (
          <ul className="flex flex-col gap-2">
            {intern.tasks.map((t) => (
              <li key={t.id} className={`${card} flex flex-wrap justify-between gap-2`}>
                <span className="break-words">{t.title} <span className="text-small text-muted-foreground">due {formatDay(t.due_on)}</span></span>
                <Tag>{t.overdue ? "Overdue" : label(t.status)}</Tag>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">No tasks assigned.</p>
        )}
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="font-medium">Check-ins</h3>
        {intern.checkins.map((c) => (
          <CheckinThread
            key={c.id}
            checkin={c}
            pending={pending}
            onReply={(body, done) => act((actor) => replyToCheckin(actor, c.id, body), "Reply sent.", done)}
          />
        ))}
        {intern.checkins.length ? null : <p className="text-muted-foreground">No check-ins yet.</p>}
      </section>
      {items.filter((i) => i.kind === "self").map((self) => (
        <section key="self" className={card}>
          <h3 className="font-medium">Self-review ({self.score_pct}%)</h3>
          <ScoreList scores={self.scores} />
          <p className="whitespace-pre-wrap break-words text-sm">{self.comment}</p>
        </section>
      ))}
      {(["midterm", "final"] as const).map((kind) => {
        const item = items.find((i) => i.kind === kind);
        return (
          <section key={kind} className={card}>
            <h3 className="mb-2 font-medium">
              {label(kind)} evaluation{item ? ` (${item.score_pct}%, ${item.author_name})` : ""}
            </h3>
            <Form
              key={item?.updated_at ?? "new"}
              onSubmit={(data) =>
                act(
                  (actor) =>
                    evaluateIntern(actor, intern.application_id, kind, {
                      scores: readScores(data, rubric),
                      comment: str(data, "comment"),
                    }),
                  "Evaluation saved.",
                )
              }
            >
              <RubricFields rubric={rubric} values={item?.scores} required />
              <Field label="Comment"><Textarea name="comment" defaultValue={item?.comment} maxLength={5000} /></Field>
              <Button type="submit" disabled={pending} className="self-start">Save {label(kind).toLowerCase()}</Button>
            </Form>
          </section>
        );
      })}
      <section>
        <h3 className="mb-2 font-medium">Completion</h3>
        <ul className="text-sm">
          {intern.completion.requirements.map((r) => (
            <li key={r.key}>{r.met ? "Met" : "Not yet"}: {r.label} ({r.detail})</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function DetailLoader({ applicationId }: { applicationId: string }) {
  const query = useActorQuery(["intern", applicationId], (actor) => getIntern(actor, applicationId));
  return <Load query={query}>{(intern) => <Detail intern={intern} />}</Load>;
}

function Cohort({ programId }: { programId: string }) {
  const query = useActorQuery(["interns", programId], (actor) => listInterns(actor, programId));
  const [openId, setOpenId] = React.useState<string | null>(null);
  if (openId) {
    return (
      <>
        <Button variant="ghost" className="mb-4" onClick={() => setOpenId(null)}>
          <ArrowLeft /> All interns
        </Button>
        <DetailLoader applicationId={openId} />
      </>
    );
  }
  return (
    <Load query={query}>
      {(rows) =>
        rows.length ? (
          <ul className="flex flex-col gap-3">
            {rows.map((row) => (
              <li key={row.application_id} className={`${card} flex flex-wrap items-center gap-3`}>
                <div className="min-w-0 flex-1 basis-60">
                  <h2 className="break-words font-medium">{row.intern.display_name}</h2>
                  <p className="text-small text-muted-foreground">{summary(row)}</p>
                </div>
                {row.group ? <Tag>{row.group}</Tag> : null}
                {row.progress.at_risk ? <Tag>At risk</Tag> : null}
                {row.certificate_id ? <Tag>Certified</Tag> : null}
                <Button variant="outline" size="sm" aria-label={`Open ${row.intern.display_name}`} onClick={() => setOpenId(row.application_id)}>
                  Open
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No interns yet" description="People appear here after they accept an offer." />
        )
      }
    </Load>
  );
}

export function InternsClient({ programId }: { programId: string }) {
  return (
    <ProgramPage programId={programId} section="interns">
      {() => <Cohort programId={programId} />}
    </ProgramPage>
  );
}
