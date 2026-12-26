import type { Metadata } from "next";

import { MyApplicationsClient } from "@/components/internships/public";

export const metadata: Metadata = { title: "My applications" };

export default function Page() {
  return <MyApplicationsClient />;
}
