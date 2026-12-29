/** FastAPI routes of quizzes, course reviews and lesson Q&A. */
import { z } from "zod";

import { apiRequest } from "@/lib/api/client";
import type { QuizResult, Review, ReviewPage } from "@/lib/contracts/content";
import { threadSchema, type Thread } from "@/lib/contracts/discussions";

const send = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

const quizResultSchema = z.object({
  passed: z.boolean(),
  score_pct: z.number(),
  questions: z.array(
    z.object({
      id: z.number(),
      correct: z.boolean(),
      options: z.array(z.object({ id: z.number(), correct: z.boolean(), explanation: z.string() })),
    }),
  ),
});

const reviewSchema = z.object({
  id: z.string(),
  author_name: z.string(),
  rating: z.number(),
  comment: z.string(),
  date: z.string(),
  hidden: z.boolean(),
});

const reviewPageSchema = z.object({
  rating: z.number(),
  review_count: z.number(),
  total: z.number(),
  offset: z.number(),
  reviews: z.array(reviewSchema),
  mine: reviewSchema.nullable(),
  can_review: z.boolean(),
});

export const submitQuizFromApi = (lessonId: string, answers: number[][]): Promise<QuizResult> =>
  apiRequest(`/lessons/${lessonId}/quiz`, quizResultSchema, send("POST", { answers }));

export const listReviewsFromApi = (courseId: string, offset: number): Promise<ReviewPage> =>
  apiRequest(`/courses/${courseId}/reviews?offset=${offset}`, reviewPageSchema);

export const saveReviewFromApi = (courseId: string, rating: number, comment: string): Promise<Review> =>
  apiRequest(`/courses/${courseId}/reviews/mine`, reviewSchema, send("PUT", { rating, comment }));

export const setReviewHiddenFromApi = (reviewId: string, hidden: boolean): Promise<Review> =>
  apiRequest(`/studio/reviews/${reviewId}/hidden`, reviewSchema, send("PUT", { hidden }));

export const listThreadsFromApi = (lessonId: string): Promise<Thread[]> =>
  apiRequest(`/lessons/${lessonId}/threads`, threadSchema.array());

const nothing = async (path: string, init: RequestInit): Promise<void> => {
  await apiRequest(path, z.undefined(), init);
};

export const createThreadFromApi = (lessonId: string, title: string, body: string) =>
  nothing(`/lessons/${lessonId}/threads`, send("POST", { title, body }));

export const replyFromApi = (threadId: string, body: string) =>
  nothing(`/threads/${threadId}/replies`, send("POST", { body }));

export const voteFromApi = (kind: "threads" | "replies", id: string, on: boolean) =>
  nothing(`/${kind}/${id}/vote`, send(on ? "PUT" : "DELETE"));

export const deletePostFromApi = (kind: "threads" | "replies", id: string) =>
  nothing(`/studio/${kind}/${id}`, send("DELETE"));
