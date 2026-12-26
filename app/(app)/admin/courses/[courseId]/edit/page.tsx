import type { Metadata } from "next";

import { CourseBuilder } from "@/components/instructor/course-builder";

export const metadata: Metadata = { title: "Admin · Edit course" };

export default async function EditCoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  return <CourseBuilder base="/admin/courses" courseId={courseId} />;
}
