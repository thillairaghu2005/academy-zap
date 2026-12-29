import { z } from "zod";

import { apiRequest } from "@/lib/api/client";
import type { CoursePath, PathInput, PathSummary } from "@/lib/contracts/learning-path";

const summarySchema = z.object({
  id: z.string(),
  title: z.string(),
  role: z.string(),
  summary: z.string(),
  category: z.string(),
  difficulty: z.enum(["Foundational", "Associate", "Professional"]),
  skills: z.array(z.string()),
  course_count: z.number(),
  total_hours: z.number(),
});

const pathSchema = summarySchema.extend({
  description: z.string(),
  credential_title: z.string(),
  status: z.enum(["draft", "published"]),
  courses: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      level: z.string(),
      estimated_hours: z.number(),
      published: z.boolean(),
    }),
  ),
  started: z.boolean(),
});

const send = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

const adminPath = (id?: string) => `/admin/paths${id ? `/${encodeURIComponent(id)}` : ""}`;

export function listPathsFromApi(): Promise<PathSummary[]> {
  return apiRequest("/paths", summarySchema.array());
}

export function getPathFromApi(id: string): Promise<CoursePath> {
  return apiRequest(`/paths/${encodeURIComponent(id)}`, pathSchema);
}

export function startPathFromApi(id: string): Promise<CoursePath> {
  return apiRequest(`/paths/${encodeURIComponent(id)}/start`, pathSchema, send("POST"));
}

export function listAdminPathsFromApi(): Promise<CoursePath[]> {
  return apiRequest(adminPath(), pathSchema.array());
}

export function savePathInApi(id: string | null, input: PathInput): Promise<CoursePath> {
  return apiRequest(adminPath(id ?? undefined), pathSchema, send(id ? "PUT" : "POST", input));
}

export function setPathPublishedInApi(id: string, published: boolean): Promise<CoursePath> {
  const action = published ? "publish" : "unpublish";
  return apiRequest(`${adminPath(id)}/${action}`, pathSchema, send("POST"));
}

export async function deletePathInApi(id: string): Promise<void> {
  await apiRequest(adminPath(id), z.undefined(), send("DELETE"));
}
