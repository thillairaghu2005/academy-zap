import type { Metadata } from "next";

import { LoginForm } from "@/components/auth/login-form";
import { AuthBackdrop } from "@/components/auth/auth-backdrop";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Zapsters.",
  alternates: { canonical: "/login" },
  robots: { index: false, follow: false },
};

/**
 * /login — anonymous visitors are redirected here by the client auth guard
 * with ?next=<path> so they land back where they were headed after signing in.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  return (
    <AuthBackdrop>
      <LoginForm next={next} oauthFailed={error === "oauth"} />
    </AuthBackdrop>
  );
}
