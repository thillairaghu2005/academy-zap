import { InstructorDashboard } from "@/components/instructor/instructor-dashboard";

export const metadata = {
  title: "Instructor Portal",
  description: "Manage authored courses, inspect learner enrollments, and access curriculum tools.",
};

export default function InstructorPage() {
  return <InstructorDashboard />;
}
