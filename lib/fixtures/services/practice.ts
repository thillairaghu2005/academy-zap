/** Practice data boundary: the FastAPI routes in backend mode, browser storage otherwise. */
import * as api from "@/lib/api/practice";
import { AUTH_MODE } from "@/lib/config";
import {
  PHOTO_MAX_BYTES,
  PHOTO_TYPES,
  type Interview,
  type InterviewInput,
  type Mentor,
  type MentorInput,
  type MyProfile,
  type ProfileInput,
  type PublicProfile,
} from "@/lib/contracts/practice";
import { MOCK_INTERVIEWS } from "@/lib/fixtures/seed/interviews";
import { MOCK_MENTORS } from "@/lib/fixtures/seed/mentors";
import { getProfileOverrides, saveProfileOverrides } from "@/lib/fixtures/store/profile";
import { DEMO_STORAGE_KEYS, readDemoStorage, writeDemoStorage } from "@/lib/fixtures/store/storage";

import { MockDataError } from "./errors";
import { getProfile } from "./profile";
import { postFile } from "./studio";

const backend = AUTH_MODE === "backend";

interface DemoState {
  mentors?: Mentor[];
  interviews?: Interview[];
  profiles?: Record<string, ProfileInput>;
}

const read = () => readDemoStorage<DemoState>(DEMO_STORAGE_KEYS.practice, {});
const write = (patch: DemoState) =>
  writeDemoStorage(DEMO_STORAGE_KEYS.practice, { ...read(), ...patch });

/** Seed mentors keep their demo-only figures; staff edits replace the list. */
const demoMentors = (): Mentor[] =>
  read().mentors ??
  MOCK_MENTORS.map(({ skill_tags, social_links: _links, ...mentor }) => ({
    ...mentor,
    skills: skill_tags,
    published: true,
  }));
const demoInterviews = () => read().interviews ?? MOCK_INTERVIEWS;

function upsert<T extends { id: string }>(rows: T[], id: string | null, input: Omit<T, "id">) {
  const row = { ...rows.find((r) => r.id === id), ...input, id: id ?? crypto.randomUUID() } as T;
  return { row, rows: id ? rows.map((r) => (r.id === id ? row : r)) : [...rows, row] };
}

export async function listMentors(): Promise<Mentor[]> {
  return backend ? api.listMentorsFromApi() : demoMentors().filter((m) => m.published);
}

export async function getMentor(id: string): Promise<Mentor> {
  if (backend) return api.getMentorFromApi(id);
  const mentor = demoMentors().find((m) => m.id === id && m.published);
  if (!mentor) throw new MockDataError("mentor_not_found", "Mentor not found.", 404);
  return mentor;
}

export async function listAdminMentors(): Promise<Mentor[]> {
  return backend ? api.listAdminMentorsFromApi() : demoMentors();
}

export async function saveMentor(id: string | null, input: MentorInput): Promise<Mentor> {
  if (backend) return api.saveMentorInApi(id, input);
  const { row, rows } = upsert(demoMentors(), id, input);
  write({ mentors: rows });
  return row;
}

export async function deleteMentor(id: string): Promise<void> {
  if (backend) return api.deleteMentorInApi(id);
  write({ mentors: demoMentors().filter((m) => m.id !== id) });
}

export async function listInterviews(): Promise<Interview[]> {
  return backend ? api.listInterviewsFromApi() : demoInterviews().filter((i) => i.published);
}

export async function listAdminInterviews(): Promise<Interview[]> {
  return backend ? api.listAdminInterviewsFromApi() : demoInterviews();
}

export async function saveInterview(id: string | null, input: InterviewInput): Promise<Interview> {
  if (backend) return api.saveInterviewInApi(id, input);
  const { row, rows } = upsert(demoInterviews(), id, input);
  write({ interviews: rows });
  return row;
}

export async function deleteInterview(id: string): Promise<void> {
  if (backend) return api.deleteInterviewInApi(id);
  write({ interviews: demoInterviews().filter((i) => i.id !== id) });
}

export async function getMyProfile(userId: string): Promise<MyProfile> {
  if (backend) return api.getMyProfileFromApi();
  const base = await getProfile(userId);
  const saved = read().profiles?.[userId];
  return {
    headline: "",
    links: [],
    public: false,
    handle: null,
    public_name: "",
    ...saved,
    name: base.display_name,
    bio: base.bio,
    skills: base.skill_tags,
    email: base.email,
    photo_url: null,
  };
}

export async function saveMyProfile(userId: string, input: ProfileInput): Promise<void> {
  if (backend) {
    await api.saveMyProfileInApi(input);
    return;
  }
  const profiles = read().profiles ?? {};
  if (input.public && !(input.handle && input.public_name.trim())) {
    throw new MockDataError("incomplete", "A public profile needs a handle and a public name.", 422);
  }
  const taken = Object.entries(profiles).some(
    ([id, p]) => id !== userId && p.handle && p.handle === input.handle,
  );
  if (taken) throw new MockDataError("handle_taken", "That handle is taken.", 409);
  write({ profiles: { ...profiles, [userId]: input } });
  saveProfileOverrides(userId, {
    ...(getProfileOverrides(userId) as Parameters<typeof saveProfileOverrides>[1]),
    display_name: input.name,
    bio: input.bio,
    skill_tags: input.skills,
  });
}

/** Backend only: the demo has no file storage. `null` removes the photo. */
export async function setMyPhoto(file: File | null): Promise<void> {
  if (!file) {
    await api.setPhotoInApi(null);
    return;
  }
  if (!PHOTO_TYPES.includes(file.type) || file.size > PHOTO_MAX_BYTES) {
    throw new MockDataError("bad_photo", "Use a JPEG, PNG or WebP image up to 2 MB.", 422);
  }
  const ticket = await api.requestPhotoUploadFromApi({
    content_type: file.type,
    size_bytes: file.size,
  });
  await postFile(ticket.url, ticket.fields, file, () => {});
  await api.setPhotoInApi(ticket.key);
}

export async function getPublicProfile(handle: string): Promise<PublicProfile> {
  if (backend) return api.getPublicProfileFromApi(handle);
  const found = Object.values(read().profiles ?? {}).find(
    (p) => p.public && p.handle === handle.toLowerCase(),
  );
  if (!found) throw new MockDataError("profile_not_found", "Profile not found.", 404);
  return { handle: found.handle!, name: found.public_name, credentials: [], problems: [] };
}
