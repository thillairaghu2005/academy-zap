import type { Metadata } from "next";

import { MarketingFooter } from "@/components/landing/marketing-footer";
import { MarketingNav } from "@/components/landing/marketing-nav";
import { FaqSection, FinalCta, DetailedPricingSection } from "@/components/landing/premium-sections";
import { MobileCtaBar } from "@/components/shared/mobile-cta-bar";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Start free with Zapsters courses. Paid courses are priced individually; payments are not open yet.",
  alternates: { canonical: "/pricing" },
  robots: { index: true, follow: true },
};

export default function PricingPage() {
  return (
    <div className="min-h-dvh overflow-x-hidden bg-background">
      <MarketingNav />
      <main id="main-content">
        <DetailedPricingSection headingAs="h1" />
        <FaqSection />
        <FinalCta />
      </main>
      <MarketingFooter />
      <MobileCtaBar analyticsLabel="pricing" />
    </div>
  );
}
