/** FastAPI routes of the learner pages. */
import { z } from "zod";

import { apiRequest } from "@/lib/api/client";
import {
  noteSchema,
  savedSchema,
  searchHitsSchema,
  type MarkKind,
  type NoteInput,
} from "@/lib/contracts/learner";

export const getSavedFromApi = () => apiRequest("/me/saved", savedSchema);

export async function setMarkFromApi(kind: MarkKind, id: string, on: boolean): Promise<void> {
  await apiRequest(`/me/marks/${kind}/${encodeURIComponent(id)}`, z.undefined(), {
    method: on ? "PUT" : "DELETE",
  });
}

export const listNotesFromApi = () => apiRequest("/me/notes", noteSchema.array());

export const addNoteFromApi = ({ course_id: _course, ...input }: NoteInput) =>
  apiRequest("/me/notes", noteSchema, { method: "POST", body: JSON.stringify(input) });

export const editNoteFromApi = (id: string, body: string) =>
  apiRequest(`/me/notes/${id}`, noteSchema, { method: "PATCH", body: JSON.stringify({ body }) });

export async function deleteNoteFromApi(id: string): Promise<void> {
  await apiRequest(`/me/notes/${id}`, z.undefined(), { method: "DELETE" });
}

export const searchFromApi = (query: string) =>
  apiRequest(`/learner/search?q=${encodeURIComponent(query.slice(0, 100))}`, searchHitsSchema);
