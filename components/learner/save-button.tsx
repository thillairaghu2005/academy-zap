"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { toast } from "sonner";

import { useSession } from "@/components/providers/session-provider";
import { Button } from "@/components/ui/button";
import { apiErrorMessage } from "@/lib/api/client";
import { getSaved, setMark } from "@/lib/fixtures/services/learner";

/** Save a course or lesson for later. Nothing for signed-out visitors. */
export function SaveButton({ kind, id }: { kind: "course" | "lesson"; id: string }) {
  const { user } = useSession();
  const userId = user?.id ?? "";
  const queryClient = useQueryClient();
  const saved = useQuery({
    queryKey: ["saved", userId],
    queryFn: () => getSaved(userId),
    enabled: Boolean(userId),
  });
  const list = kind === "course" ? saved.data?.courses : saved.data?.lessons;
  const isSaved = Boolean(list?.some((item) => item.id === id));
  const toggle = useMutation({
    mutationFn: () => setMark(userId, kind, id, !isSaved),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["saved", userId] }),
    onError: (error: Error) => toast.error(apiErrorMessage(error)),
  });

  if (!userId) return null;
  const Icon = isSaved ? BookmarkCheck : Bookmark;
  return (
    <Button
      variant="outline"
      aria-pressed={isSaved}
      disabled={!saved.data || toggle.isPending}
      onClick={() => toggle.mutate()}
    >
      <Icon />
      {isSaved ? "Saved" : "Save"} {kind}
    </Button>
  );
}
