/** Mentors, interview practice and profiles (`platform_core/contracts/practice.py`). */

export interface MentorInput {
  name: string;
  role: string;
  company: string;
  years_experience: number;
  bio: string;
  skills: string[];
  languages: string[];
  office_hours: string;
  published: boolean;
}

export interface Mentor extends MentorInput {
  id: string;
}

export interface InterviewInput {
  title: string;
  description: string;
  duration_minutes: number;
  format: string;
  questions: string[];
  published: boolean;
}

export interface Interview extends InterviewInput {
  id: string;
}

export interface ProfileLink {
  label: string;
  url: string;
}

export interface ProfileInput {
  name: string;
  headline: string;
  bio: string;
  links: ProfileLink[];
  skills: string[];
  public: boolean;
  handle: string | null;
  public_name: string;
}

export interface MyProfile extends ProfileInput {
  email: string;
  photo_url: string | null;
}

export interface PublicProfile {
  handle: string;
  name: string;
  credentials: { title: string; issued_at: string }[];
  problems: { id: string; title: string; difficulty: string }[];
}

export const HANDLE_PATTERN = "[a-z0-9][a-z0-9\\-]{1,28}[a-z0-9]";
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
