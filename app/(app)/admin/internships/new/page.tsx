import type { Metadata } from "next";

import { NewProgramClient } from "@/components/internships/admin-programs";

export const metadata: Metadata = { title: "Admin · New program" };

export default function Page() {
  return <NewProgramClient />;
}
