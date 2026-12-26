import type { Metadata } from "next";

import { SegmentsClient } from "@/components/admin/segments-client";

export const metadata: Metadata = { title: "Admin · Segments" };

export default function AdminSegmentsPage() {
  return <SegmentsClient />;
}
