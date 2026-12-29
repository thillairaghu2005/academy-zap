"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { apiErrorMessage } from "@/lib/api/client";
import { NOTE_MAX, type LessonNote } from "@/lib/contracts/learner";
import { deleteNote, editNote } from "@/lib/fixtures/services/learner";

/** One note with edit and delete. `heading` is the link back to the moment it was taken. */
export function NoteItem({
  note,
  userId,
  heading,
}: {
  note: LessonNote;
  userId: string;
  heading: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = React.useState<string | null>(null);
  const change = useMutation({
    mutationFn: (body: string | null) =>
      body === null ? deleteNote(userId, note.id) : editNote(userId, note.id, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["notes", userId] });
      setDraft(null);
    },
    onError: (error: Error) => toast.error(apiErrorMessage(error)),
  });

  return (
    <li className="rounded-lg border border-border bg-card p-4">
      <div className="text-sm">{heading}</div>
      {draft === null ? (
        <p className="mt-2 whitespace-pre-wrap break-words text-base text-foreground">{note.body}</p>
      ) : (
        <Textarea
          className="mt-2"
          aria-label="Edit note"
          maxLength={NOTE_MAX}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {draft === null ? (
          <>
            <Button variant="ghost" size="sm" onClick={() => setDraft(note.body)}>
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={change.isPending}
              onClick={() => window.confirm("Delete this note?") && change.mutate(null)}
            >
              Delete
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" disabled={!draft.trim() || change.isPending} onClick={() => change.mutate(draft)}>
              Save changes
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setDraft(null)}>
              Cancel
            </Button>
          </>
        )}
      </div>
    </li>
  );
}
