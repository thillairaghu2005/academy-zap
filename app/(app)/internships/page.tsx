import type { Metadata } from "next";

import { InternshipsClient } from "@/components/internships/public";

export const metadata: Metadata = { title: "Internships" };

export default function Page() {
  return <InternshipsClient />;
}
