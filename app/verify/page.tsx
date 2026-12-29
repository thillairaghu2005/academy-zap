import type { Metadata } from "next";

import { VerifyCard } from "@/components/account/verify-card";
import { AuthBackdrop } from "@/components/auth/auth-backdrop";

export const metadata: Metadata = {
  title: "Verify your email",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <AuthBackdrop>
      <VerifyCard />
    </AuthBackdrop>
  );
}
