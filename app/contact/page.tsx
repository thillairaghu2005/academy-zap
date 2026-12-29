import type { Metadata } from "next";
import Link from "next/link";

import { BusinessDetails } from "@/app/about/business-details";
import { MarketingFooter } from "@/components/landing/marketing-footer";
import { MarketingNav } from "@/components/landing/marketing-nav";
import { PageContainer } from "@/components/shared/page-container";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Contact",
  description: "How to reach Zapsters Academy: support tickets, support email and business address.",
  path: "/contact",
  index: true,
});

export default function ContactPage() {
  return (
    <div className="min-h-dvh bg-background">
      <MarketingNav />
      <PageContainer as="main" id="main-content">
        <div className="mx-auto max-w-3xl rounded-lg border border-border bg-card p-6 sm:p-10">
          <h1 className="font-display text-h1">Contact</h1>
          <p className="mt-8 text-sm leading-6 text-muted-foreground">
            For help with your account or a course,{" "}
            <Link href="/support/new" className="font-medium text-foreground underline">
              open a support ticket
            </Link>
            . You need to be signed in.
          </p>
          <BusinessDetails />
        </div>
      </PageContainer>
      <MarketingFooter />
    </div>
  );
}
