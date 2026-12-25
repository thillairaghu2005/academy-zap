import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getCourse } from "@/lib/fixtures/services/content";
import { MockDataError } from "@/lib/fixtures/services/errors";
import { PlayerClient } from "@/components/courses/player-client";
import { RemoteCoursePlayer } from "@/components/shared/remote-pages";
import { AUTH_MODE } from "@/lib/config";

interface LearnPageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: "Player",
  description: "Video player — signed manifests, captions and progress.",
};

export default async function LearnPage({ params }: LearnPageProps) {
  const { id } = await params;
  if (AUTH_MODE === "backend") return <RemoteCoursePlayer id={id} />;

  let course;
  try {
    course = await getCourse(id);
  } catch (err) {
    if (err instanceof MockDataError && err.status === 404) notFound();
    throw err;
  }

  return <PlayerClient course={course} />;
}
