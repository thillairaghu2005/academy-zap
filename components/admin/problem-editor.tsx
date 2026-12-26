"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import { Checkbox, Field, NativeSelect } from "@/components/instructor/fields";
import { PageContainer } from "@/components/shared/page-container";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiErrorMessage } from "@/lib/api/client";
import type {
  AdminProblem,
  HiddenCase,
  ProblemDifficulty,
  ProblemInput,
  SampleCase,
} from "@/lib/contracts/judge";
import { saveStudioProblem } from "@/lib/fixtures/services/problem-studio";

const BLANK: ProblemInput = {
  title: "",
  difficulty: "easy",
  estimated_minutes: 15,
  topics: [],
  is_free: false,
  statement: "",
  constraints: [],
  starter_code: "",
  time_limit_ms: 2000,
  memory_limit_kb: 262144,
  sample_cases: [{ input: "", output: "" }],
  hidden_cases: [{ input: "", expected_output: "" }],
};

const list = (text: string, separator: string) =>
  text.split(separator).map((item) => item.trim()).filter(Boolean);

const CODE = "font-mono text-small font-normal";

function Cases<T extends SampleCase | HiddenCase>({
  title,
  hint,
  cases,
  blank,
  max,
  outputKey,
  onChange,
}: {
  title: string;
  hint: string;
  cases: T[];
  blank: T;
  max: number;
  outputKey: keyof T & string;
  onChange: (cases: T[]) => void;
}) {
  const set = (index: number, key: string, value: string) =>
    onChange(cases.map((item, i) => (i === index ? { ...item, [key]: value } : item)));

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div>
        <h2 className="font-display text-lg font-semibold">{title}</h2>
        <p className="text-small text-muted-foreground">{hint}</p>
      </div>
      {cases.map((item, index) => (
        // Cases have no ids; rows are only added or removed by the buttons below.
        <fieldset key={index} className="flex flex-col gap-3 border-t border-border pt-3">
          <legend className="sr-only">{`${title} ${index + 1}`}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={`Input ${index + 1}`}>
              <Textarea className={CODE} maxLength={65536} value={item.input} onChange={(e) => set(index, "input", e.target.value)} />
            </Field>
            <Field label={`Expected output ${index + 1}`}>
              <Textarea className={CODE} maxLength={65536} value={String(item[outputKey] ?? "")} onChange={(e) => set(index, outputKey, e.target.value)} />
            </Field>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            aria-label={`Remove ${title.toLowerCase()} ${index + 1}`}
            onClick={() => onChange(cases.filter((_, i) => i !== index))}
          >
            Remove
          </Button>
        </fieldset>
      ))}
      <Button type="button" variant="outline" className="self-start" disabled={cases.length >= max} onClick={() => onChange([...cases, blank])}>
        Add case
      </Button>
    </Card>
  );
}

export function ProblemEditor({
  problem,
  onClose,
  onSaved,
}: {
  problem?: AdminProblem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = React.useState<ProblemInput>(() => {
    if (!problem) return BLANK;
    const { id: _id, slug: _slug, published: _published, ...input } = problem;
    return input;
  });
  const [topics, setTopics] = React.useState(draft.topics.join(", "));
  const [constraints, setConstraints] = React.useState(draft.constraints.join("\n"));
  const set = <K extends keyof ProblemInput>(key: K, value: ProblemInput[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const save = useMutation({
    mutationFn: () =>
      saveStudioProblem(
        { ...draft, topics: list(topics, ","), constraints: list(constraints, "\n") },
        problem?.id,
      ),
    onSuccess: () => {
      toast.success(problem ? "Problem saved." : "Draft created.");
      onSaved();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : apiErrorMessage(error)),
  });

  const number = (key: "estimated_minutes" | "time_limit_ms", min: number, max: number) => (
    <Input type="number" required min={min} max={max} value={draft[key] || ""} onChange={(e) => set(key, Number(e.target.value))} />
  );

  return (
    <PageContainer narrow>
      <Button variant="outline" size="sm" onClick={onClose}>
        <ArrowLeft className="size-4" /> All problems
      </Button>
      <h1 className="mt-4 font-display text-h1">{problem ? "Edit problem" : "New problem"}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {problem?.published ? "Published: saved changes are live." : "Draft: learners can't see it."}
      </p>

      <form
        className="mt-6 flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <Card className="flex flex-col gap-4 p-5">
          <Field label="Title">
            <Input required maxLength={200} value={draft.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <Field label="Statement (Markdown)">
            <Textarea required rows={8} maxLength={20000} className="font-normal" value={draft.statement} onChange={(e) => set("statement", e.target.value)} />
          </Field>
          <Field label="Constraints, one per line">
            <Textarea rows={3} className="font-normal" value={constraints} onChange={(e) => setConstraints(e.target.value)} />
          </Field>
          <Field label="Starter code (Python)">
            <Textarea rows={6} maxLength={65536} spellCheck={false} className={CODE} value={draft.starter_code} onChange={(e) => set("starter_code", e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Difficulty">
              <NativeSelect value={draft.difficulty} onChange={(e) => set("difficulty", e.target.value as ProblemDifficulty)}>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </NativeSelect>
            </Field>
            <Field label="Topics, comma separated">
              <Input value={topics} onChange={(e) => setTopics(e.target.value)} />
            </Field>
            <Field label="Estimated minutes">{number("estimated_minutes", 1, 600)}</Field>
            <Field label="Time limit (ms)">{number("time_limit_ms", 100, 10000)}</Field>
            <Field label="Memory limit (MB)">
              <Input type="number" required min={32} max={256} value={draft.memory_limit_kb / 1024 || ""} onChange={(e) => set("memory_limit_kb", Math.round(Number(e.target.value) * 1024))} />
            </Field>
          </div>
          <Checkbox label="Free (no purchase needed)" checked={draft.is_free} onChange={(e) => set("is_free", e.target.checked)} />
        </Card>

        <Cases
          title="Sample cases"
          hint="Shown to learners on the problem page."
          cases={draft.sample_cases}
          blank={{ input: "", output: "" }}
          max={10}
          outputKey="output"
          onChange={(cases) => set("sample_cases", cases)}
        />
        <Cases
          title="Hidden test cases"
          hint="Used for grading and never shown to learners. At least one is needed to publish."
          cases={draft.hidden_cases}
          blank={{ input: "", expected_output: "" }}
          max={50}
          outputKey="expected_output"
          onChange={(cases) => set("hidden_cases", cases)}
        />

        <Button type="submit" className="self-start" disabled={save.isPending}>
          {save.isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
          {problem ? "Save changes" : "Create draft"}
        </Button>
      </form>
    </PageContainer>
  );
}
