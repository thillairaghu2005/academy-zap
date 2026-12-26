import type { Metadata } from "next";

import { CertificatesClient } from "@/components/courses/certificates-client";

export const metadata: Metadata = {
  title: "Certificates",
  description: "Your Zapsters course certificates.",
  robots: { index: false, follow: false },
};

export default function CertificatesPage() {
  return <CertificatesClient />;
}
