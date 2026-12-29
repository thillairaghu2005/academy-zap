import type { Metadata } from "next";

import { ResetForm } from "@/components/account/reset-form";
import { AuthBackdrop } from "@/components/auth/auth-backdrop";

export const metadata: Metadata = {
  title: "Reset your password",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <AuthBackdrop>
      <ResetForm />
    </AuthBackdrop>
  );
}
