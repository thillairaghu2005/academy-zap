import type { Metadata } from "next";

import { CourseBuilder } from "@/components/instructor/course-builder";

export const metadata: Metadata = { title: "Admin · New course" };

export default function NewCoursePage() {
  return <CourseBuilder base="/admin/courses" />;
}
