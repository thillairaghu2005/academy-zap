import type { Metadata } from "next";

import { OnboardingQuiz } from "@/components/account/onboarding-quiz";

export const metadata: Metadata = { title: "Get started" };

export default function Page() {
  return <OnboardingQuiz />;
}
