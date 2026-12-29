/** Lesson Q&A, mirrors `Reply` and `Thread` in backend/platform_core/contracts/content.py. */
import { z } from "zod";

export const replySchema = z.object({
  id: z.string(),
  author_name: z.string(),
  instructor: z.boolean(),
  body: z.string(),
  created_at: z.string(),
  upvotes: z.number(),
  voted: z.boolean(),
});

export const threadSchema = replySchema.extend({
  title: z.string(),
  instructor_answered: z.boolean(),
  replies: z.array(replySchema),
});

export type Reply = z.infer<typeof replySchema>;
export type Thread = z.infer<typeof threadSchema>;
