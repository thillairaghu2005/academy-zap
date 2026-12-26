import type { Metadata } from "next";
import { Suspense } from "react";

import { LabCatalogClient } from "@/components/lab/catalog-client";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Virtual Labs",
  description:
    "Provision isolated browser-based sandbox environments, work through guided engineering objectives in an interactive terminal, and validate hands-on skills.",
  path: "/labs",
  keywords: ["virtual labs", "cybersecurity sandbox", "cloud labs", "interactive terminal"],
  index: true,
});

export default function LabsPage() {
  // LabCatalogClient reads useSearchParams (URL-synced filters) — it must be
  // inside a Suspense boundary for static prerendering (same as /courses).
  return (
    <Suspense>
      <LabCatalogClient />
    </Suspense>
  );
}
