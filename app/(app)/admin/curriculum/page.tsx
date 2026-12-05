import type { Metadata } from "next";

import { AdminCurriculumClient } from "@/components/admin/curriculum-client";

export const metadata: Metadata = {
  title: "Paths, Categories & Announcements — Admin",
};

export default function AdminCurriculumPage() {
  return <AdminCurriculumClient />;
}
