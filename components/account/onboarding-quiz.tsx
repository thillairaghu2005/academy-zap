"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { Onboarding } from "@/lib/contracts/account";
import type { CareerTrack, CourseLevel } from "@/lib/contracts/content";
import { saveOnboarding } from "@/lib/fixtures/services/account";
import { searchCatalog } from "@/lib/fixtures/services/content";
import { Field, NativeSelect } from "@/components/instructor/fields";
import { useSession } from "@/components/providers/session-provider";
import { PageContainer } from "@/components/shared/page-container";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { errorText } from "./error-text";
import { recommendCourse } from "./recommend";

const GOALS: Record<CareerTrack, string> = {
  web_development: "Build web applications",
  ai_ml: "Work with AI and machine learning",
  cyber_security: "Work in cyber security",
  cloud: "Work with cloud and DevOps",
  data_science: "Work with data",
  game_dev: "Make games",
  interview_prep: "Prepare for interviews",
};
const LEVELS: Record<CourseLevel, string> = {
  beginner: "New to this",
  intermediate: "Know the basics",
  advanced: "Experienced",
};
const HOURS = { 2: "1 to 2", 5: "3 to 5", 10: "6 to 10", 20: "More than 10" };

export function OnboardingQuiz() {
  const { user } = useSession();
  const client = useQueryClient();
  const [answers, setAnswers] = React.useState<Onboarding>({
    goal: "web_development",
    level: "beginner",
    hours_per_week: 5,
    format: "watch",
  });
  const finish = useMutation({
    mutationFn: async () => {
      // The quiz can set preferences, which apply app-wide.
      client.setQueryData(["account", user!.id], await saveOnboarding(answers, user!));
      const catalog = await searchCatalog({ pageSize: 100 });
      return recommendCourse(catalog.hits, answers);
    },
  });
  const set = <K extends keyof Onboarding>(key: K, value: Onboarding[K]) =>
    setAnswers((current) => ({ ...current, [key]: value }));
  const course = finish.data;

  return (
    <PageContainer narrow>
      <h1 className="font-display text-h1">
        {finish.isSuccess ? "Your starting point" : "Tell us where to start"}
      </h1>
      <Card className="mt-6">
        <CardContent className="flex flex-col gap-4">
          {finish.isSuccess ? (
            <>
              {course ? (
                <div>
                  <p className="font-display text-h3">{course.title}</p>
                  <p className="mt-1 text-small text-muted-foreground">{course.subtitle}</p>
                </div>
              ) : (
                <p>No course is published yet.</p>
              )}
              <div className="flex flex-wrap gap-3">
                {course ? (
                  <Button asChild>
                    <Link href={`/courses/${course.id}`}>Open course</Link>
                  </Button>
                ) : null}
                <Button asChild variant="outline">
                  <Link href="/learning-paths">See learning paths</Link>
                </Button>
                <Button variant="ghost" onClick={() => finish.reset()}>
                  Change my answers
                </Button>
              </div>
            </>
          ) : (
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                finish.mutate();
              }}
            >
              <Field label="What is your goal?">
                <NativeSelect
                  value={answers.goal}
                  onChange={(e) => set("goal", e.target.value as CareerTrack)}
                >
                  {Object.entries(GOALS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Your current level">
                <NativeSelect
                  value={answers.level}
                  onChange={(e) => set("level", e.target.value as CourseLevel)}
                >
                  {Object.entries(LEVELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Hours per week">
                <NativeSelect
                  value={answers.hours_per_week}
                  onChange={(e) => set("hours_per_week", Number(e.target.value))}
                >
                  {Object.entries(HOURS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Would you rather watch or read?">
                <NativeSelect
                  value={answers.format}
                  onChange={(e) => set("format", e.target.value as Onboarding["format"])}
                >
                  <option value="watch">Watch videos</option>
                  <option value="read">Read and practise</option>
                </NativeSelect>
              </Field>
              {finish.error ? (
                <p role="alert" className="text-small text-destructive">
                  {errorText(finish.error)}
                </p>
              ) : null}
              <Button type="submit" className="w-fit" disabled={finish.isPending}>
                Show my recommendation
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
