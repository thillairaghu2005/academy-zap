import type { Metadata } from "next";

import { PublicProfileView } from "@/components/profile/public-profile";

export const metadata: Metadata = { title: "Public profile", robots: { index: false } };

export default async function PublicProfilePage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  return (
    <main id="main-content">
      <PublicProfileView handle={handle} />
    </main>
  );
}
