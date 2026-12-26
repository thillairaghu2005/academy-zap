import type { Metadata } from "next";

import { AuthBackdrop } from "@/components/auth/auth-backdrop";
import { SetPasswordForm } from "@/components/auth/set-password-form";

export const metadata: Metadata = {
  title: "Set your password",
  robots: { index: false, follow: false },
};

/** Public and outside the app shell: imported users arrive here signed out. */
export default function SetPasswordPage() {
  return (
    <AuthBackdrop>
      <SetPasswordForm />
    </AuthBackdrop>
  );
}
