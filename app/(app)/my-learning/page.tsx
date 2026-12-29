import type { Metadata } from "next";

import { MyLearningClient } from "@/components/learner/my-learning-client";

export const metadata: Metadata = {
  title: "My learning",
  description: "Your enrolled courses and progress.",
};

export default function MyLearningPage() {
  return <MyLearningClient />;
}
