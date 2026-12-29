"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { apiErrorMessage } from "@/lib/api/client";
import type { QuizResult, QuizView } from "@/lib/contracts/content";

export function Quiz({
  quiz,
  onSubmit,
  onRetry,
}: {
  quiz: QuizView;
  onSubmit: (answers: number[][]) => Promise<QuizResult>;
  onRetry: () => void;
}) {
  /** Chosen option ids by question id. */
  const [chosen, setChosen] = React.useState<Record<number, number[]>>({});
  const submit = useMutation({ mutationFn: onSubmit });
  const result = submit.data;
  const complete = quiz.questions.every((q) => chosen[q.id]?.length);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit.mutate(quiz.questions.map((_, id) => chosen[id] ?? []));
      }}
    >
      {quiz.questions.map((question, number) => {
        const graded = result?.questions.find((q) => q.id === question.id);
        const picked = chosen[question.id] ?? [];
        return (
          <fieldset key={question.id} disabled={Boolean(result) || submit.isPending} className="min-w-0 rounded-lg border border-border bg-card p-4 sm:p-6">
            <legend className="sr-only">Question {number + 1}</legend>
            <p className="break-words font-semibold">
              {number + 1}. {question.prompt}
            </p>
            <p className="text-sm text-muted-foreground">
              {graded ? (graded.correct ? "Correct" : "Incorrect") : question.multiple ? "Choose all that apply" : "Choose one"}
            </p>
            {question.options.map((option) => {
              const mark = graded?.options.find((o) => o.id === option.id);
              return (
                <div key={option.id}>
                  <label className="flex min-h-11 items-center gap-3 py-1 text-sm">
                    <input
                      type={question.multiple ? "checkbox" : "radio"}
                      name={`question-${question.id}`}
                      className="size-5 shrink-0 accent-primary"
                      checked={picked.includes(option.id)}
                      onChange={(e) =>
                        setChosen((all) => ({
                          ...all,
                          [question.id]: !question.multiple
                            ? [option.id]
                            : e.target.checked
                              ? [...picked, option.id]
                              : picked.filter((id) => id !== option.id),
                        }))
                      }
                    />
                    <span className="min-w-0 break-words">{option.text}</span>
                  </label>
                  {mark && (
                    <p className="ml-8 break-words text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">{mark.correct ? "Right answer. " : "Not right. "}</span>
                      {mark.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </fieldset>
        );
      })}

      {submit.error && (
        <p role="alert" className="text-sm text-destructive">
          {apiErrorMessage(submit.error)}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm font-medium">
          {result
            ? `You scored ${result.score_pct}%. ${result.passed ? "Passed." : `${quiz.pass_pct}% is needed to pass.`}`
            : `${quiz.pass_pct}% to pass`}
        </p>
        {result ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              submit.reset();
              setChosen({});
              onRetry();
            }}
          >
            Try again
          </Button>
        ) : (
          <Button type="submit" disabled={!complete || submit.isPending}>
            Submit answers
          </Button>
        )}
      </div>
    </form>
  );
}
