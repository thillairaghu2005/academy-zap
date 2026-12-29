"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { NoteItem } from "@/components/learner/note-item";
import { SaveButton } from "@/components/learner/save-button";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { apiErrorMessage } from "@/lib/api/client";
import { NOTE_MAX } from "@/lib/contracts/learner";
import { addNote, listNotes } from "@/lib/fixtures/services/learner";
import { timestamp } from "@/lib/learner-export";

/** The video.js element of the lesson on screen, if it has one. */
const video = () => document.querySelector<HTMLVideoElement>("video.vjs-tech");

/** Notes of one lesson, stamped with the video position. Mount one per lesson (key it). */
export function PlayerNotes({
  courseId,
  lessonId,
  userId,
}: {
  courseId: string;
  lessonId: string;
  userId: string;
}) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = React.useState("");
  // Taken when typing starts: the video may play on while the note is written.
  const [at, setAt] = React.useState<number | null>(null);
  const notes = useQuery({ queryKey: ["notes", userId], queryFn: () => listNotes(userId) });
  const add = useMutation({
    mutationFn: () =>
      addNote(userId, { course_id: courseId, lesson_id: lessonId, body: draft, position_seconds: at }),
    onSuccess: async () => {
      setDraft("");
      setAt(null);
      await queryClient.invalidateQueries({ queryKey: ["notes", userId] });
    },
    onError: (error: Error) => toast.error(apiErrorMessage(error)),
  });
  const here = (notes.data ?? [])
    .filter((note) => note.lesson_id === lessonId)
    .sort((a, b) => (a.position_seconds ?? 0) - (b.position_seconds ?? 0));

  const seek = (seconds: number) => {
    const player = video();
    if (!player) return;
    player.currentTime = seconds;
    player.scrollIntoView({ block: "center" });
  };

  return (
    <section aria-label="Lesson notes" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-semibold">Your notes</h3>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" asChild>
            <Link href="/notes">All notes</Link>
          </Button>
          <SaveButton kind="lesson" id={lessonId} />
          <SaveButton kind="course" id={courseId} />
        </div>
      </div>
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          add.mutate();
        }}
      >
        <Textarea
          aria-label="New note"
          placeholder="Write a note about this lesson"
          maxLength={NOTE_MAX}
          value={draft}
          onChange={(event) => {
            if (!draft) {
              const player = video();
              setAt(player ? Math.floor(player.currentTime) : null);
            }
            setDraft(event.target.value);
          }}
        />
        <Button type="submit" disabled={!draft.trim() || add.isPending}>
          Add note{draft && at !== null ? ` at ${timestamp(at)}` : ""}
        </Button>
      </form>
      {notes.isError && (
        <p role="alert" className="text-sm text-muted-foreground">
          Your notes could not be loaded.
        </p>
      )}
      <ul className="space-y-2">
        {here.map((note) => (
          <NoteItem
            key={note.id}
            note={note}
            userId={userId}
            heading={
              note.position_seconds === null ? null : (
                <Button variant="outline" size="sm" onClick={() => seek(note.position_seconds ?? 0)}>
                  {timestamp(note.position_seconds)}
                </Button>
              )
            }
          />
        ))}
      </ul>
    </section>
  );
}
