import type { Metadata } from "next";

import { PracticeAdmin } from "@/components/admin/practice-client";

export const metadata: Metadata = { title: "Mentors and interviews", robots: { index: false } };

export default function AdminPracticePage() {
  return <PracticeAdmin />;
}
