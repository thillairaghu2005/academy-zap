import { CourseBuilder } from "@/components/instructor/course-builder";

export const metadata = { title: "New course" };

export default function NewCoursePage() {
  return <CourseBuilder base="/instructor/courses" />;
}
