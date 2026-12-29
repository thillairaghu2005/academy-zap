import type { Metadata } from "next";

import { AdminCurriculumClient } from "@/components/admin/curriculum-client";

export const metadata: Metadata = {
  title: "Learning Paths — Admin",
};

export default function AdminCurriculumPage() {
  return <AdminCurriculumClient />;
}
