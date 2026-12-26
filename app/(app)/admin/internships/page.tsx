import type { Metadata } from "next";

import { ProgramsClient } from "@/components/internships/admin-programs";

export const metadata: Metadata = { title: "Admin · Internships" };

export default function Page() {
  return <ProgramsClient />;
}
