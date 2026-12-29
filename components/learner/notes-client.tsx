"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Download, NotebookPen } from "lucide-react";

import { NoteItem } from "@/components/learner/note-item";
import { LearnerPage, Loaded } from "@/components/learner/page";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listNotes } from "@/lib/fixtures/services/learner";
import { downloadFile, lessonHref, notesToMarkdown, timestamp } from "@/lib/learner-export";

export function NotesClient() {
  return (
    <LearnerPage title="Notes" description="Everything you noted, linked back to the lesson.">
      {(user) => <NotesList userId={user.id} />}
    </LearnerPage>
  );
}

function NotesList({ userId }: { userId: string }) {
  const notes = useQuery({ queryKey: ["notes", userId], queryFn: () => listNotes(userId) });
  const [query, setQuery] = React.useState("");
  const term = query.trim().toLowerCase();
  const all = notes.data ?? [];
  const visible = all.filter((n) =>
    `${n.body} ${n.lesson_title} ${n.course_title}`.toLowerCase().includes(term),
  );

  return (
    <Loaded queries={[notes]}>
      {all.length === 0 ? (
        <EmptyState
          icon={NotebookPen}
          title="No notes yet"
          description="Write one under any lesson in the course player."
          primaryAction={
            <Button asChild>
              <Link href="/my-learning">Go to my learning</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Input
              type="search"
              aria-label="Search notes"
              placeholder="Search notes"
              className="max-w-sm"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <Button
              variant="outline"
              disabled={!visible.length}
              onClick={() =>
                downloadFile(
                  "notes.md",
                  "text/markdown",
                  notesToMarkdown(visible, window.location.origin),
                )
              }
            >
              <Download />
              Export Markdown
            </Button>
          </div>
          {visible.length === 0 ? (
            <p role="status" className="text-muted-foreground">No notes match your search.</p>
          ) : (
            <ul className="space-y-3">
              {visible.map((note) => (
                <NoteItem
                  key={note.id}
                  note={note}
                  userId={userId}
                  heading={
                    <Link
                      href={lessonHref(note.course_id, note.lesson_id, note.position_seconds)}
                      className="inline-flex min-h-11 flex-wrap items-center gap-x-2 rounded-md underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {note.course_title} · {note.lesson_title}
                      {note.position_seconds !== null && ` · ${timestamp(note.position_seconds)}`}
                    </Link>
                  }
                />
              ))}
            </ul>
          )}
        </div>
      )}
    </Loaded>
  );
}
