import type { Metadata } from "next";

import { SavedClient } from "@/components/learner/saved-client";

export const metadata: Metadata = {
  title: "Saved",
  description: "Your saved courses and lessons.",
};

export default function SavedPage() {
  return <SavedClient />;
}
