import type { Metadata } from "next";
import Link from "next/link";
import { MarketingNav } from "@/components/landing/marketing-nav";
import { MarketingFooter } from "@/components/landing/marketing-footer";
import { FaqSection, FinalCta } from "@/components/landing/premium-sections";

export const metadata: Metadata = {
  title: "FAQ — Frequently Asked Questions",
  description: "Answers about free and paid courses, who makes them, and how progression works.",
  alternates: { canonical: "/faq" },
  robots: { index: true, follow: true },
};

export default function FaqPage() {
  return (
    <div className="min-h-dvh bg-background">
      <MarketingNav />
      <main id="main-content">
        <FaqSection headingAs="h1" />
        <p className="-mt-8 px-4 pb-16 text-center text-muted-foreground">
          Still unsure?{" "}
          <Link href="/support/new" className="inline-flex min-h-11 items-center font-medium text-foreground underline">
            Ask support
          </Link>
        </p>
        <FinalCta />
      </main>
      <MarketingFooter />
    </div>
  );
}
