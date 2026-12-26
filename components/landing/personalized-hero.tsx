"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";

import { useSession } from "@/components/providers/session-provider";
import { BlockGround, ColorBlocks } from "@/components/shared/color-blocks";
import { Button } from "@/components/ui/button";
import { listMyLearning } from "@/lib/fixtures/services/content";

/** The signed-in hero: a greeting and the next action. */
export function PersonalizedHero() {
  const { user } = useSession();
  const userId = user?.id ?? "";
  const learningQuery = useQuery({ queryKey: ["my-learning", userId], queryFn: () => listMyLearning(userId), enabled: Boolean(userId) });
  const resumeItem = learningQuery.data?.find((item) => item.enrollment.last_lesson_id !== null);

  if (!user) return null;

  const resumeHref = resumeItem ? `/courses/${resumeItem.course.id}/learn` : "/courses";

  return (
    <section className="relative isolate flex flex-col items-center gap-6 overflow-hidden px-4 py-16 text-center sm:py-24">
      <BlockGround />
      <ColorBlocks shape="stepped" className="left-[5%] top-8" />
      <ColorBlocks shape="hook" className="right-[5%] top-10" />
      <ColorBlocks shape="ell" className="bottom-8 right-[8%]" />
      <h1 className="max-w-2xl break-words font-display text-3xl font-semibold">
        Welcome back, {user.display_name.split(" ")[0]}.
      </h1>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href={resumeHref}>{resumeItem ? "Resume lesson" : "Browse courses"}</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/judge">Open the Judge</Link>
        </Button>
      </div>
    </section>
  );
}
