"use client";

import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Quiz, QuizOption, QuizQuestion } from "@/lib/contracts/content";
import { Checkbox, Field } from "./fields";

const blankOption = (): QuizOption => ({ text: "", correct: false, explanation: "" });
const blankQuestion = (): QuizQuestion => ({ prompt: "", multiple: false, options: [blankOption(), blankOption()] });

export function QuizEditor({ name, quiz, onChange }: { name: string; quiz: Quiz; onChange: (quiz: Quiz) => void }) {
  const setQuestions = (questions: QuizQuestion[]) => onChange({ ...quiz, questions });

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Checkbox label="Shuffle questions and answers" checked={quiz.shuffle} onChange={(e) => onChange({ ...quiz, shuffle: e.target.checked })} />
      {quiz.questions.map((question, q) => {
        const set = (patch: Partial<QuizQuestion>) =>
          setQuestions(quiz.questions.map((x, i) => (i === q ? { ...x, ...patch } : x)));
        const setOption = (o: number, patch: Partial<QuizOption>) =>
          set({ options: question.options.map((x, i) => (i === o ? { ...x, ...patch } : x)) });
        return (
          // Index keys are fine: every input is controlled, so nothing is left behind on removal.
          <fieldset key={q} className="flex min-w-0 flex-col gap-3 rounded-md border border-border p-3">
            <legend className="px-1 text-small font-medium">Question {q + 1}</legend>
            <Field label={`Question ${q + 1} text`}>
              <Textarea className="min-h-16 resize-y font-normal" maxLength={2000} value={question.prompt} onChange={(e) => set({ prompt: e.target.value })} />
            </Field>
            <Checkbox
              label="Several answers are correct"
              checked={question.multiple}
              onChange={(e) =>
                set({
                  multiple: e.target.checked,
                  // Single choice keeps only the first correct answer.
                  options: e.target.checked
                    ? question.options
                    : question.options.map((x, i) => ({ ...x, correct: i === question.options.findIndex((y) => y.correct) })),
                })
              }
            />
            {question.options.map((option, o) => (
              <div key={o} className="flex min-w-0 flex-col gap-2 border-t border-border pt-2">
                <Field label={`Answer ${o + 1}`}>
                  <Input maxLength={1000} value={option.text} onChange={(e) => setOption(o, { text: e.target.value })} />
                </Field>
                <Field label={`Explanation for answer ${o + 1} (optional)`}>
                  <Input maxLength={2000} value={option.explanation} onChange={(e) => setOption(o, { explanation: e.target.value })} />
                </Field>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex min-h-11 items-center gap-3 text-small font-medium">
                    <input
                      type={question.multiple ? "checkbox" : "radio"}
                      name={`${name}-correct-${q}`}
                      className="size-5 shrink-0 accent-primary"
                      checked={option.correct}
                      onChange={(e) =>
                        set({
                          options: question.options.map((x, i) => ({
                            ...x,
                            correct: i === o ? e.target.checked : question.multiple && x.correct,
                          })),
                        })
                      }
                    />
                    Correct
                  </label>
                  {question.options.length > 2 && (
                    <Button type="button" variant="ghost" size="icon" aria-label={`Remove answer ${o + 1} of question ${q + 1}`} onClick={() => set({ options: question.options.filter((_, i) => i !== o) })}>
                      <Trash2 />
                    </Button>
                  )}
                </div>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              {question.options.length < 10 && (
                <Button type="button" variant="outline" onClick={() => set({ options: [...question.options, blankOption()] })}>
                  <Plus />
                  Add answer
                </Button>
              )}
              <Button type="button" variant="ghost" onClick={() => setQuestions(quiz.questions.filter((_, i) => i !== q))}>
                <Trash2 />
                Remove question {q + 1}
              </Button>
            </div>
          </fieldset>
        );
      })}
      {quiz.questions.length < 50 && (
        <Button type="button" variant="outline" className="self-start" onClick={() => setQuestions([...quiz.questions, blankQuestion()])}>
          <Plus />
          Add question
        </Button>
      )}
    </div>
  );
}
