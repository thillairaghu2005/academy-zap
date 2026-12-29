import type { Metadata } from "next";

import { LearningSettings } from "@/components/account/learning-settings";

export const metadata: Metadata = { title: "Learning preferences" };

export default function Page() {
  return <LearningSettings />;
}
