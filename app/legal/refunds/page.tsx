import type { Metadata } from "next";
import Link from "next/link";

import { LastUpdated } from "@/components/shared/last-updated";
import { PageContainer } from "@/components/shared/page-container";
import { business } from "@/lib/business";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Refunds and Cancellation",
  description: "How to ask Zapsters Academy for a refund or cancellation.",
  path: "/legal/refunds",
  index: true,
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-h3">{title}</h2>
      <div className="mt-3 flex flex-col gap-3 text-sm leading-6 text-muted-foreground">{children}</div>
    </section>
  );
}

export default function RefundsPage() {
  return (
    <PageContainer as="main" id="main-content">
      <div className="mx-auto max-w-3xl rounded-lg border border-border bg-card p-6 sm:p-10">
        <h1 className="font-display text-h1">Refunds and Cancellation</h1>
        <LastUpdated date="2026-12-29" className="mt-4" />
        <p className="mt-8 text-sm leading-6 text-muted-foreground">
          Payments are not open yet and no charges are made.
        </p>

        <Section title="Terms">
          <p>Refund window: {business.refundWindow}</p>
          <p>Pro-rating: {business.proRating}</p>
        </Section>

        <Section title="How to ask for a refund">
          <p>
            Sign in and{" "}
            <Link href="/support/new" className="font-medium text-foreground underline">
              open a support ticket
            </Link>
            . Say which purchase it is about and why you are asking.
          </p>
        </Section>

        <Section title="Contact">
          <p className="break-words">Support email: {business.supportEmail}</p>
        </Section>
      </div>
    </PageContainer>
  );
}
