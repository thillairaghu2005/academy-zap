import type { Metadata } from "next";

import { NotesClient } from "@/components/learner/notes-client";

export const metadata: Metadata = {
  title: "Notes",
  description: "Your lesson notes.",
};

export default function NotesPage() {
  return <NotesClient />;
}
