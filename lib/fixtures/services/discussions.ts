/** Lesson Q&A boundary. Demo posts live in memory for the page load. */
import * as api from "@/lib/api/course-features";
import { AUTH_MODE } from "@/lib/config";
import type { Reply, Thread } from "@/lib/contracts/discussions";
import type { SessionUser } from "@/lib/contracts/session";

const backend = AUTH_MODE === "backend";
const demo = new Map<string, Thread[]>();

type Kind = "threads" | "replies";

const post = (user: SessionUser, body: string): Reply => ({
  id: crypto.randomUUID(),
  author_name: user.display_name,
  instructor: ["author", "admin", "super_admin"].includes(user.role),
  body,
  created_at: new Date().toISOString(),
  upvotes: 0,
  voted: false,
});

const all = () => [...demo.values()].flat();

export async function listThreads(lessonId: string): Promise<Thread[]> {
  if (backend) return api.listThreadsFromApi(lessonId);
  return structuredClone(demo.get(lessonId) ?? []);
}

export async function createThread(lessonId: string, title: string, body: string, user: SessionUser): Promise<void> {
  if (backend) return api.createThreadFromApi(lessonId, title, body);
  const thread = { ...post(user, body), title, instructor_answered: false, replies: [] };
  demo.set(lessonId, [thread, ...(demo.get(lessonId) ?? [])]);
}

export async function reply(threadId: string, body: string, user: SessionUser): Promise<void> {
  if (backend) return api.replyFromApi(threadId, body);
  const thread = all().find((t) => t.id === threadId);
  if (!thread) return;
  const answer = post(user, body);
  thread.replies.push(answer);
  thread.instructor_answered ||= answer.instructor;
}

export async function vote(kind: Kind, id: string, on: boolean): Promise<void> {
  if (backend) return api.voteFromApi(kind, id, on);
  const row = (kind === "threads" ? all() : all().flatMap((t) => t.replies)).find((r) => r.id === id);
  if (!row || row.voted === on) return;
  row.voted = on;
  row.upvotes += on ? 1 : -1;
}

/** Staff only. */
export async function deletePost(kind: Kind, id: string): Promise<void> {
  if (backend) return api.deletePostFromApi(kind, id);
  for (const [lessonId, threads] of demo) {
    demo.set(
      lessonId,
      kind === "threads"
        ? threads.filter((t) => t.id !== id)
        : threads.map((t) => {
            const replies = t.replies.filter((r) => r.id !== id);
            return { ...t, replies, instructor_answered: replies.some((r) => r.instructor) };
          }),
    );
  }
}
