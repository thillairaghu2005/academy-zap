import type { Metadata } from "next";

import { PrivacySettings } from "@/components/account/privacy-settings";

export const metadata: Metadata = { title: "Privacy and data" };

export default function Page() {
  return <PrivacySettings />;
}
