import type { Metadata } from "next";
import Link from "next/link";

import { BusinessDetails } from "@/app/about/business-details";
import { MarketingFooter } from "@/components/landing/marketing-footer";
import { MarketingNav } from "@/components/landing/marketing-nav";
import { PageContainer } from "@/components/shared/page-container";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "About",
  description: "What Zapsters Academy is and who runs it.",
  path: "/about",
  index: true,
});

export default function AboutPage() {
  return (
    <div className="min-h-dvh bg-background">
      <MarketingNav />
      <PageContainer as="main" id="main-content">
        <div className="mx-auto max-w-3xl rounded-lg border border-border bg-card p-6 sm:p-10">
          <h1 className="font-display text-h1">About Zapsters Academy</h1>
          <p className="mt-8 text-sm leading-6 text-muted-foreground">
            Zapsters Academy is an online learning platform with courses, coding practice problems, virtual labs and
            assessments.
          </p>
          <h2 className="mt-8 font-display text-h3">Who runs it</h2>
          <BusinessDetails />
          <Link href="/contact" className="mt-6 inline-flex min-h-11 items-center text-sm font-medium underline">
            Contact us
          </Link>
        </div>
      </PageContainer>
      <MarketingFooter />
    </div>
  );
}
