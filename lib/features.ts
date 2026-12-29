import { AUTH_MODE, DEMO_MODE } from "@/lib/config";

/** Signed in against the real API: nothing made up may be shown. */
export const REAL_BACKEND = AUTH_MODE === "backend" && !DEMO_MODE;

/**
 * Surfaces that only read browser fixtures. Remove an entry when its API exists.
 * ponytail: one hand-kept list; per-feature server flags if these ship one by one.
 */
const FIXTURE_ONLY = [
  "/admin/analytics",
  "/admin/orders",
  "/cart",
  "/challenges",
  "/checkout",
  "/guilds",
  "/interviews",
  "/leaderboards",
  "/mentors",
  "/profile",
];

export function isAvailable(href: string, real = REAL_BACKEND): boolean {
  if (!real) return true;
  const path = href.split(/[?#]/)[0]!;
  // Terminal lab sessions run on a scripted shell; notebook labs are real.
  if (/^\/labs\/[^/]+\/session\//.test(path)) return false;
  return !FIXTURE_ONLY.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}
