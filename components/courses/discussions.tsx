"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { ThumbsUp, Trash2 } from "lucide-react";

import { useSession } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, apiErrorMessage } from "@/lib/api/client";
import type { Reply } from "@/lib/contracts/discussions";
import * as qa from "@/lib/fixtures/services/discussions";

/** Questions about one lesson. Key it by lesson id so drafts do not follow the learner around. */
export function DiscussionsPanel({ lessonId }: { lessonId: string }) {
  const { user, isInstructor } = useSession();
  const queryClient = useQueryClient();
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const key = ["discussions", lessonId, user?.id];
  const { data: threads, error } = useQuery({ queryKey: key, queryFn: () => qa.listThreads(lessonId) });
  // Every change is "do it, then reload the list".
  const change = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  // No access to the lesson: the lesson itself already says why.
  if (!user || (error instanceof ApiError && error.status === 403)) return null;

  const post = (kind: "threads" | "replies", row: Reply) => (
    <>
      <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">{row.author_name}</span>
        {row.instructor && <Badge variant="secondary">Instructor</Badge>}
        <time dateTime={row.created_at}>{formatDistanceToNow(new Date(row.created_at))} ago</time>
      </p>
      <p className="mt-1 whitespace-pre-line break-words text-sm">{row.body}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={row.voted}
          aria-label={`Upvote, ${row.upvotes} so far`}
          className="aria-pressed:bg-secondary"
          disabled={change.isPending}
          onClick={() => change.mutate(() => qa.vote(kind, row.id, !row.voted))}
        >
          <ThumbsUp className="size-4" /> {row.upvotes}
        </Button>
        {isInstructor && (
          <Button
            variant="ghost"
            size="sm"
            disabled={change.isPending}
            onClick={() => {
              if (window.confirm("Delete this post?")) change.mutate(() => qa.deletePost(kind, row.id));
            }}
          >
            <Trash2 className="size-4" /> Delete
          </Button>
        )}
      </div>
    </>
  );

  return (
    <section aria-labelledby="qa-heading" className="space-y-4">
      <h3 id="qa-heading" className="font-display text-lg font-semibold">Questions and answers</h3>
      <form
        className="space-y-2 rounded-lg border border-border bg-card p-4"
        onSubmit={(e) => {
          e.preventDefault();
          change.mutate(async () => {
            await qa.createThread(lessonId, title.trim(), body.trim(), user);
            setTitle("");
            setBody("");
          });
        }}
      >
        <Input aria-label="Question title" placeholder="Your question in one line" required minLength={3} maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        <Textarea aria-label="Question details" placeholder="Details" required maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} />
        <Button type="submit" disabled={title.trim().length < 3 || !body.trim() || change.isPending}>
          Ask
        </Button>
      </form>

      {(error || change.error) && (
        <p role="alert" className="text-sm text-destructive">{apiErrorMessage(error ?? change.error)}</p>
      )}
      {threads?.length === 0 && <p className="text-sm text-muted-foreground">No questions yet.</p>}
      {threads?.map((thread) => (
        <article key={thread.id} className="rounded-lg border border-border bg-card p-4">
          <h4 className="break-words font-medium">{thread.title}</h4>
          {thread.instructor_answered && <Badge variant="outline">Instructor answered</Badge>}
          <div className="mt-2">{post("threads", thread)}</div>
          {thread.replies.length > 0 && (
            <ul className="mt-3 space-y-3 border-l-2 border-border pl-4">
              {thread.replies.map((reply) => (
                <li key={reply.id}>{post("replies", reply)}</li>
              ))}
            </ul>
          )}
          <ReplyForm
            pending={change.isPending}
            onSend={(text, done) =>
              change.mutate(async () => {
                await qa.reply(thread.id, text, user);
                done();
              })
            }
          />
        </article>
      ))}
    </section>
  );
}

function ReplyForm({ pending, onSend }: { pending: boolean; onSend: (text: string, done: () => void) => void }) {
  const [text, setText] = React.useState("");
  return (
    <form
      className="mt-3 flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSend(text.trim(), () => setText(""));
      }}
    >
      <Input aria-label="Reply" placeholder="Write a reply" maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
      <Button type="submit" variant="outline" disabled={!text.trim() || pending}>
        Reply
      </Button>
    </form>
  );
}
