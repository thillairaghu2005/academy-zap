import { CourseBuilder } from "@/components/instructor/course-builder";

export const metadata = { title: "Edit course" };

export default async function EditCoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CourseBuilder base="/instructor/courses" courseId={id} />;
}
