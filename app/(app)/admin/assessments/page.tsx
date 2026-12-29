import type { Metadata } from "next";

import { AdminAssessmentsClient } from "@/components/assessments/admin-client";

export const metadata: Metadata = { title: "Assessments" };

export default function AdminAssessmentsPage() {
  return <AdminAssessmentsClient />;
}
