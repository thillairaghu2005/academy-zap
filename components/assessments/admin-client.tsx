"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import type {
  AdminAssessment,
  AssessmentInput,
  QuestionDifficulty,
  QuestionInput,
  QuestionType,
} from "@/lib/contracts/assessment";
import {
  listAdminAssessments,
  saveAssessment,
  setAssessmentPublished,
} from "@/lib/fixtures/services/assessment";
import { listStudioProblems } from "@/lib/fixtures/services/problem-studio";
import { listStudioCourses } from "@/lib/fixtures/services/studio";
import { apiErrorMessage } from "@/lib/api/client";
import { useSession } from "@/components/providers/session-provider";
import { Field, NativeSelect } from "@/components/instructor/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageContainer } from "@/components/shared/page-container";
import { ErrorState } from "@/components/shared/error-state";
import { SkeletonLines } from "@/components/shared/skeletons";

const BLANK_QUESTION: QuestionInput = {
  type: "mcq",
  difficulty: "easy",
  prompt: "",
  domain: "",
  explanation: "",
  options: ["", ""],
  correct_option: 0,
  accepted_answers: [],
  problem_id: null,
  starter_code: "",
};

const BLANK: AssessmentInput = {
  title: "",
  category: "",
  description: "",
  course_id: null,
  estimated_minutes: 30,
  attempts_allowed: 3,
  passing_percent: 70,
  questions: [BLANK_QUESTION],
};

/** Drops the blank lines a textarea leaves, and whatever the question's type does not use. */
function cleaned(form: AssessmentInput): AssessmentInput {
  const lines = (values: string[]) => values.map((v) => v.trim()).filter(Boolean);
  return {
    ...form,
    questions: form.questions.map((q) => ({
      ...q,
      options: q.type === "mcq" ? lines(q.options) : [],
      correct_option: q.type === "mcq" ? q.correct_option : null,
      accepted_answers: q.type === "short_answer" ? lines(q.accepted_answers) : [],
      problem_id: q.type === "code" ? q.problem_id : null,
    })),
  };
}

export function AdminAssessmentsClient() {
  const { user } = useSession();
  const queryClient = useQueryClient();
  // "new" is the blank editor, null the list.
  const [editing, setEditing] = React.useState<AdminAssessment | "new" | null>(null);
  const query = useQuery({
    queryKey: ["admin-assessments"],
    queryFn: listAdminAssessments,
    enabled: Boolean(user),
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin-assessments"] });
    void queryClient.invalidateQueries({ queryKey: ["assessment"] });
  };
  const publish = useMutation({
    mutationFn: (a: AdminAssessment) => setAssessmentPublished(a.id, a.status !== "published"),
    onSuccess: (a) => {
      toast.success(a.status === "published" ? "Published." : "Unpublished.");
      refresh();
    },
    onError: (error) => toast.error(apiErrorMessage(error)),
  });

  if (editing) {
    return (
      <Editor
        assessment={editing === "new" ? null : editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          refresh();
          setEditing(null);
        }}
      />
    );
  }

  return (
    <PageContainer>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-h1">Assessments</h1>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline">
            <Link href="/admin/assessments/reviews">Grading queue</Link>
          </Button>
          <Button onClick={() => setEditing("new")}>New assessment</Button>
        </div>
      </div>
      <div className="mt-6 flex flex-col gap-3">
        {query.isLoading ? <SkeletonLines count={4} /> : null}
        {query.isError ? (
          <ErrorState
            title="Assessments unavailable"
            message={apiErrorMessage(query.error)}
            onRetry={() => query.refetch()}
          />
        ) : null}
        {query.data?.length === 0 ? <p className="text-sm">No assessments yet.</p> : null}
        {query.data?.map((a) => (
          <Card key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="truncate font-medium">{a.title}</p>
              <p className="text-small text-muted-foreground">
                {a.questions.length} questions · {a.category}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{a.status === "published" ? "Published" : "Draft"}</Badge>
              <Button variant="outline" onClick={() => setEditing(a)}>Edit</Button>
              <Button variant="outline" disabled={publish.isPending} onClick={() => publish.mutate(a)}>
                {a.status === "published" ? "Unpublish" : "Publish"}
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </PageContainer>
  );
}

function Editor({
  assessment,
  onClose,
  onSaved,
}: {
  assessment: AdminAssessment | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = React.useState<AssessmentInput>(() => {
    if (!assessment) return BLANK;
    const { id: _id, slug: _slug, status: _status, ...input } = assessment;
    return input;
  });
  const courses = useQuery({ queryKey: ["studio-courses"], queryFn: () => listStudioCourses() });
  const problems = useQuery({ queryKey: ["admin-problems"], queryFn: () => listStudioProblems() });
  const save = useMutation({
    mutationFn: () => saveAssessment(assessment?.id ?? null, cleaned(form)),
    onSuccess: () => {
      toast.success("Saved.");
      onSaved();
    },
    onError: (error) => toast.error(apiErrorMessage(error)),
  });

  const set = <K extends keyof AssessmentInput>(key: K, value: AssessmentInput[K]) =>
    setForm((current) => ({ ...current, [key]: value }));
  const setQuestion = (index: number, patch: Partial<QuestionInput>) =>
    set("questions", form.questions.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  const number = (label: string, key: "estimated_minutes" | "attempts_allowed" | "passing_percent", max: number) => (
    <Field label={label}>
      <Input type="number" required min={1} max={max} value={form[key]} onChange={(e) => set(key, Number(e.target.value))} />
    </Field>
  );

  return (
    <PageContainer narrow>
      <Button variant="ghost" onClick={onClose} className="gap-1.5">
        <ArrowLeft className="size-4" />
        Back
      </Button>
      <h1 className="mt-3 font-display text-h1">{assessment ? "Edit assessment" : "New assessment"}</h1>
      <form
        className="mt-6 flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Card className="flex flex-col gap-4 p-5">
          <Field label="Title">
            <Input required maxLength={200} value={form.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <Field label="Category">
            <Input required maxLength={80} value={form.category} onChange={(e) => set("category", e.target.value)} />
          </Field>
          <Field label="Description">
            <Textarea maxLength={4000} value={form.description} onChange={(e) => set("description", e.target.value)} />
          </Field>
          <Field label="Course">
            <NativeSelect required value={form.course_id ?? ""} onChange={(e) => set("course_id", e.target.value || null)}>
              <option value="">Pick a course</option>
              {courses.data?.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </NativeSelect>
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            {number("Minutes", "estimated_minutes", 600)}
            {number("Attempts", "attempts_allowed", 20)}
            {number("Passing %", "passing_percent", 100)}
          </div>
        </Card>

        {form.questions.map((q, i) => (
          // New questions have no id; rows are only added or removed by the buttons below.
          <Card key={q.id ?? i} className="flex flex-col gap-4 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-h3">Question {i + 1}</h2>
              <Button type="button" variant="ghost" onClick={() => set("questions", form.questions.filter((_, n) => n !== i))}>
                Remove
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Type">
                <NativeSelect value={q.type} onChange={(e) => setQuestion(i, { type: e.target.value as QuestionType })}>
                  <option value="mcq">Multiple choice</option>
                  <option value="short_answer">Short answer</option>
                  <option value="code">Code</option>
                </NativeSelect>
              </Field>
              <Field label="Difficulty">
                <NativeSelect value={q.difficulty} onChange={(e) => setQuestion(i, { difficulty: e.target.value as QuestionDifficulty })}>
                  <option value="easy">Easy (10)</option>
                  <option value="medium">Medium (15)</option>
                  <option value="hard">Hard (25)</option>
                </NativeSelect>
              </Field>
              <Field label="Domain">
                <Input maxLength={80} value={q.domain} onChange={(e) => setQuestion(i, { domain: e.target.value })} />
              </Field>
            </div>
            <Field label="Question">
              <Textarea required maxLength={4000} value={q.prompt} onChange={(e) => setQuestion(i, { prompt: e.target.value })} />
            </Field>
            {q.type === "mcq" ? (
              <>
                <Field label="Options, one per line">
                  <Textarea
                    required
                    value={q.options.join("\n")}
                    onChange={(e) => setQuestion(i, { options: e.target.value.split("\n") })}
                  />
                </Field>
                <Field label="Correct option">
                  <NativeSelect value={q.correct_option ?? 0} onChange={(e) => setQuestion(i, { correct_option: Number(e.target.value) })}>
                    {q.options.map((option, n) => (
                      <option key={n} value={n}>{option || `Option ${n + 1}`}</option>
                    ))}
                  </NativeSelect>
                </Field>
              </>
            ) : q.type === "short_answer" ? (
              <Field label="Accepted answers, one per line">
                <Textarea
                  required
                  value={q.accepted_answers.join("\n")}
                  onChange={(e) => setQuestion(i, { accepted_answers: e.target.value.split("\n") })}
                />
              </Field>
            ) : (
              <>
                <Field label="Graded by the hidden tests of">
                  <NativeSelect required value={q.problem_id ?? ""} onChange={(e) => setQuestion(i, { problem_id: e.target.value || null })}>
                    <option value="">Pick a judge problem</option>
                    {problems.data?.map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Starter code">
                  <Textarea className="font-mono text-small" value={q.starter_code} onChange={(e) => setQuestion(i, { starter_code: e.target.value })} />
                </Field>
              </>
            )}
            <Field label="Explanation, shown after submission">
              <Textarea maxLength={4000} value={q.explanation} onChange={(e) => setQuestion(i, { explanation: e.target.value })} />
            </Field>
          </Card>
        ))}

        <div className="flex flex-wrap justify-between gap-3">
          <Button type="button" variant="outline" onClick={() => set("questions", [...form.questions, BLANK_QUESTION])}>
            Add question
          </Button>
          <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
        </div>
      </form>
    </PageContainer>
  );
}
