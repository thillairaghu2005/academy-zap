import { z } from "zod";

import { apiRequest } from "@/lib/api/client";
import type { UploadTicket } from "@/lib/contracts/internships";
import type {
  Interview,
  InterviewInput,
  Mentor,
  MentorInput,
  MyProfile,
  ProfileInput,
  PublicProfile,
} from "@/lib/contracts/practice";

const mentorSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  company: z.string(),
  years_experience: z.number(),
  bio: z.string(),
  skills: z.array(z.string()),
  languages: z.array(z.string()),
  office_hours: z.string(),
  published: z.boolean(),
});

const interviewSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  duration_minutes: z.number(),
  format: z.string(),
  questions: z.array(z.string()),
  published: z.boolean(),
});

const profileSchema = z.object({
  name: z.string(),
  email: z.string(),
  headline: z.string(),
  bio: z.string(),
  links: z.array(z.object({ label: z.string(), url: z.string() })),
  skills: z.array(z.string()),
  public: z.boolean(),
  handle: z.string().nullable(),
  public_name: z.string(),
  photo_url: z.string().nullable(),
});

const publicSchema = z.object({
  handle: z.string(),
  name: z.string(),
  credentials: z.array(z.object({ title: z.string(), issued_at: z.string() })),
  problems: z.array(z.object({ id: z.string(), title: z.string(), difficulty: z.string() })),
});

const ticketSchema = z.object({
  url: z.string(),
  fields: z.record(z.string(), z.string()),
  key: z.string(),
});

const send = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});
const at = (base: string, id?: string | null) =>
  id ? `${base}/${encodeURIComponent(id)}` : base;

export const listMentorsFromApi = (): Promise<Mentor[]> =>
  apiRequest("/mentors", mentorSchema.array());
export const getMentorFromApi = (id: string): Promise<Mentor> =>
  apiRequest(at("/mentors", id), mentorSchema);
export const listAdminMentorsFromApi = (): Promise<Mentor[]> =>
  apiRequest("/admin/mentors", mentorSchema.array());
export const saveMentorInApi = (id: string | null, input: MentorInput): Promise<Mentor> =>
  apiRequest(at("/admin/mentors", id), mentorSchema, send(id ? "PUT" : "POST", input));
export async function deleteMentorInApi(id: string): Promise<void> {
  await apiRequest(at("/admin/mentors", id), z.undefined(), send("DELETE"));
}

export const listInterviewsFromApi = (): Promise<Interview[]> =>
  apiRequest("/interviews", interviewSchema.array());
export const listAdminInterviewsFromApi = (): Promise<Interview[]> =>
  apiRequest("/admin/interviews", interviewSchema.array());
export const saveInterviewInApi = (id: string | null, input: InterviewInput): Promise<Interview> =>
  apiRequest(at("/admin/interviews", id), interviewSchema, send(id ? "PUT" : "POST", input));
export async function deleteInterviewInApi(id: string): Promise<void> {
  await apiRequest(at("/admin/interviews", id), z.undefined(), send("DELETE"));
}

export const getMyProfileFromApi = (): Promise<MyProfile> =>
  apiRequest("/me/profile", profileSchema);
export const saveMyProfileInApi = (input: ProfileInput): Promise<MyProfile> =>
  apiRequest("/me/profile", profileSchema, send("PUT", input));
export const requestPhotoUploadFromApi = (input: {
  content_type: string;
  size_bytes: number;
}): Promise<UploadTicket> =>
  apiRequest("/me/profile/photo/upload", ticketSchema, send("POST", input));
export const setPhotoInApi = (key: string | null): Promise<MyProfile> =>
  apiRequest("/me/profile/photo", profileSchema, send("PUT", { key }));
export const getPublicProfileFromApi = (handle: string): Promise<PublicProfile> =>
  apiRequest(at("/u", handle), publicSchema);
