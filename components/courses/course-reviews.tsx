"use client";

import * as React from "react";
import { Star } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useSession } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { apiErrorMessage } from "@/lib/api/client";
import type { Review } from "@/lib/contracts/content";
import type { SessionUser } from "@/lib/contracts/session";
import { getCourseReviews, saveReview, setReviewHidden } from "@/lib/fixtures/services/reviews";
import { formatReviewDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export function CourseReviews({ courseId }: { courseId: string }) {
  const { user, isInstructor } = useSession();
  return user ? <Reviews courseId={courseId} user={user} staff={isInstructor} /> : null;
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex items-center gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={cn("size-4", n <= Math.round(rating) ? "fill-foreground text-foreground" : "text-muted-foreground/40")} />
      ))}
    </span>
  );
}

function Reviews({ courseId, user, staff }: { courseId: string; user: SessionUser; staff: boolean }) {
  const queryClient = useQueryClient();
  const [offset, setOffset] = React.useState(0);
  const key = ["course-reviews", courseId, user.id];
  const { data, error } = useQuery({
    queryKey: [...key, offset],
    queryFn: () => getCourseReviews(courseId, offset, user),
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: key });
    void queryClient.invalidateQueries({ queryKey: ["course-detail", courseId] });
  };
  const hide = useMutation({
    mutationFn: (review: Review) => setReviewHidden(review.id, !review.hidden),
    onSuccess: refresh,
  });

  return (
    <section aria-labelledby="reviews-heading" className="space-y-4">
      <h2 id="reviews-heading" className="font-display text-h3 text-foreground">Reviews</h2>
      {error ? (
        <p role="alert" className="text-sm text-muted-foreground">{apiErrorMessage(error, "Reviews could not be loaded.")}</p>
      ) : !data ? (
        <p className="text-sm text-muted-foreground">Loading reviews…</p>
      ) : (
        <>
          {data.review_count > 0 ? (
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-display text-h3">{data.rating.toFixed(1)}</span>
              <Stars rating={data.rating} />
              <span className="text-muted-foreground">
                {data.review_count.toLocaleString()} {data.review_count === 1 ? "review" : "reviews"}
              </span>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">No reviews yet.</p>
          )}

          {data.can_review && (
            <ReviewForm key={data.mine?.id ?? "new"} courseId={courseId} user={user} mine={data.mine} onSaved={refresh} />
          )}

          <ul className="divide-y divide-border">
            {data.reviews.map((review) => (
              <li key={review.id} className="space-y-1 py-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="break-words text-sm font-semibold">{review.author_name}</span>
                  <Stars rating={review.rating} />
                  <time className="text-xs text-muted-foreground" dateTime={review.date}>
                    {formatReviewDate(review.date)}
                  </time>
                  {review.hidden && <Badge variant="outline">Hidden</Badge>}
                </div>
                <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{review.comment}</p>
                {staff && (
                  <Button variant="ghost" size="sm" disabled={hide.isPending} onClick={() => hide.mutate(review)}>
                    {review.hidden ? "Show review" : "Hide review"}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {hide.error && <p role="alert" className="text-sm text-destructive">{apiErrorMessage(hide.error)}</p>}

          {(offset > 0 || offset + data.reviews.length < data.total) && (
            <div className="flex gap-2">
              <Button variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 5))}>
                Newer
              </Button>
              <Button variant="outline" disabled={offset + data.reviews.length >= data.total} onClick={() => setOffset(offset + 5)}>
                Older
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function ReviewForm({ courseId, user, mine, onSaved }: { courseId: string; user: SessionUser; mine: Review | null; onSaved: () => void }) {
  const [rating, setRating] = React.useState(mine?.rating ?? 0);
  const [comment, setComment] = React.useState(mine?.comment ?? "");
  const save = useMutation({
    mutationFn: () => saveReview(courseId, rating, comment.trim(), user),
    onSuccess: onSaved,
  });

  return (
    <form
      className="space-y-3 rounded-lg border border-border bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <fieldset>
        <legend className="text-sm font-medium">{mine ? "Your review" : "Rate this course"}</legend>
        <div className="flex flex-wrap">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="flex size-11 cursor-pointer items-center justify-center rounded-md has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary">
              <input type="radio" name="rating" className="sr-only" checked={rating === n} onChange={() => setRating(n)} />
              <Star className={cn("size-6", n <= rating ? "fill-foreground text-foreground" : "text-muted-foreground/50")} aria-hidden="true" />
              <span className="sr-only">{n} out of 5</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Textarea aria-label="Your review" required maxLength={4000} value={comment} onChange={(e) => setComment(e.target.value)} />
      {mine?.hidden && <p className="text-sm text-muted-foreground">Staff have hidden your review.</p>}
      {save.error && <p role="alert" className="text-sm text-destructive">{apiErrorMessage(save.error)}</p>}
      <Button type="submit" disabled={!rating || !comment.trim() || save.isPending}>
        {mine ? "Update review" : "Post review"}
      </Button>
    </form>
  );
}
