"use client";

import * as React from "react";

import { Field } from "@/components/instructor/fields";
import { EmptyState } from "@/components/shared/empty-state";
import { PageContainer } from "@/components/shared/page-container";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Decision, ReviewItem } from "@/lib/contracts/internships";
import { getWorkFileUrl, listReviewQueue, reviewSubmission } from "@/lib/fixtures/services/internships";

import {
  card,
  DownloadButton,
  Form,
  formatDay,
  Heading,
  label,
  Load,
  readScores,
  RubricFields,
  str,
  useAct,
  useActorQuery,
} from "./shared";

function Review({ item }: { item: ReviewItem }) {
  const { act, pending } = useAct();
  const { task } = item;
  const submission = task.submissions[0]!;
  const [error, setError] = React.useState("");
  const send = (data: FormData, decision: Decision) => {
    const feedback = str(data, "feedback");
    if (decision === "changes_requested" && !feedback) return setError("Say what to change.");
    setError("");
    act(
      (actor) => reviewSubmission(actor, submission.id, { decision, feedback, scores: readScores(data, task.rubric) }),
      decision === "approved" ? "Approved." : "Changes requested.",
    );
  };
  return (
    <li className={`${card} flex flex-col gap-3`}>
      <div>
        <h2 className="break-words font-medium">{task.title}</h2>
        <p className="break-words text-small text-muted-foreground">
          {item.intern_name} · {item.program_title} · sent {formatDay(submission.created_at)}
        </p>
      </div>
      {task.auto_check ? (
        <p className="text-sm font-medium">
          Automatic check: {task.auto_check.passed ? "passed" : "not passed"}
          {task.auto_check.best_score === null ? " (no runs)" : ` (best ${task.auto_check.best_score}%)`}
        </p>
      ) : null}
      <div className="rounded-md border border-border p-3 text-sm">
        <p className="text-muted-foreground">{label(submission.kind)}</p>
        {submission.url ? (
          <a href={submission.url} target="_blank" rel="noopener noreferrer" className="break-all underline">{submission.url}</a>
        ) : null}
        {submission.text ? <p className="whitespace-pre-wrap break-words">{submission.text}</p> : null}
        {submission.file_name ? (
          <DownloadButton get={(actor) => getWorkFileUrl(actor, submission.id)}>Download {submission.file_name}</DownloadButton>
        ) : null}
      </div>
      {task.acceptance.length ? (
        <ul className="list-disc pl-5 text-small text-muted-foreground">{task.acceptance.map((a) => <li key={a}>{a}</li>)}</ul>
      ) : null}
      {/* Enter in a score field requests changes, the reversible choice. */}
      <Form onSubmit={(data) => send(data, "changes_requested")}>
        <RubricFields rubric={task.rubric} />
        <Field label="Feedback"><Textarea name="feedback" maxLength={5000} /></Field>
        {error ? <p role="alert" className="text-small font-medium text-destructive">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={pending} onClick={(e) => send(new FormData(e.currentTarget.form!), "approved")}>
            Approve
          </Button>
          <Button type="submit" variant="outline" disabled={pending}>Request changes</Button>
        </div>
      </Form>
    </li>
  );
}

export function ReviewQueueClient() {
  const query = useActorQuery(["review"], listReviewQueue);
  return (
    <PageContainer narrow>
      <Heading title="Review queue" sub="Oldest first." />
      <Load query={query}>
        {(items) =>
          items.length ? (
            <ul className="flex flex-col gap-4">
              {items.map((item) => <Review key={item.task.submissions[0]!.id} item={item} />)}
            </ul>
          ) : (
            <EmptyState title="Nothing to review" />
          )
        }
      </Load>
    </PageContainer>
  );
}
