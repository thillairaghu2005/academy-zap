import type { Metadata } from "next";

import { ReviewQueueClient } from "@/components/internships/admin-review";

export const metadata: Metadata = { title: "Admin · Review queue" };

export default function Page() {
  return <ReviewQueueClient />;
}
