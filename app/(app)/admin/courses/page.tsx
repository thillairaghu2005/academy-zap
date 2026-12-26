import type { Metadata } from "next";

import { CourseList } from "@/components/instructor/course-list";

export const metadata: Metadata = {
  title: "Admin · Courses",
  description: "Create, edit and publish courses.",
};

export default function AdminCoursesPage() {
  return <CourseList base="/admin/courses" />;
}
