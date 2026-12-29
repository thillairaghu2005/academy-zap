/** Account contracts — mirror of `backend/platform_core/contracts/account.py`. */
import type { CareerTrack, CourseLevel } from "./content";

export type LearningFormat = "watch" | "read";

export interface Onboarding {
  goal: CareerTrack;
  level: CourseLevel;
  hours_per_week: number;
  format: LearningFormat;
}

export const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;

export interface Preferences {
  default_format: LearningFormat;
  playback_speed: number;
  captions: boolean;
  font_size: "default" | "large" | "larger";
  reduced_motion: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  default_format: "watch",
  playback_speed: 1,
  captions: false,
  font_size: "default",
  reduced_motion: false,
};

export interface Account {
  email: string;
  email_verified: boolean;
  has_password: boolean;
  onboarding: Onboarding | null;
  preferences: Preferences;
}

export interface AccountSession {
  id: string;
  user_agent: string;
  created_at: string;
  last_seen_at: string;
  current: boolean;
}
