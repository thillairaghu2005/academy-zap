import { CourseList } from "@/components/instructor/course-list";

export const metadata = {
  title: "Course studio",
  description: "Create, edit and publish your courses.",
};

export default function InstructorPage() {
  return <CourseList base="/instructor/courses" />;
}
