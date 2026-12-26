import Link from "next/link";
import { ChevronDown } from "lucide-react";

import { BlockGround, ColorBlocks } from "@/components/shared/color-blocks";
import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/seo/json-ld";

const faq = [
  {
    question: "Is Zapsters free to try?",
    answer: "Yes. You can create a free account and take the courses marked free.",
  },
  {
    question: "Can I buy paid courses?",
    answer: "Not yet. Payments are not built, so paid courses stay locked.",
  },
  {
    question: "Who makes the courses?",
    answer: "Zapsters writes and publishes its own courses. It is not a marketplace.",
  },
  {
    question: "Can I learn on a phone?",
    answer: "Yes. The site is designed to work on narrow screens and touch.",
  },
  {
    question: "How does progression work?",
    answer: "Completed lessons, Code Judge submissions and lab objectives earn XP, which builds your rank and streak.",
  },
];

export function FaqSection({ headingAs: Heading = "h2" }: { headingAs?: "h1" | "h2" }) {
  const jsonLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })) };
  return (
    <section>
      <JsonLd data={jsonLd} />
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-8 sm:py-20">
        <Heading className="text-center font-display text-h2">Questions</Heading>
        <div className="mt-8 divide-y divide-border rounded-lg border border-border bg-card">
          {faq.map((item, index) => (
            <details key={item.question} name="faq" open={index === 0} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 font-medium focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden">
                {item.question}
                <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" />
              </summary>
              <p className="px-5 pb-5 text-muted-foreground">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="relative isolate overflow-hidden border-t border-border bg-card">
      <BlockGround />
      <ColorBlocks shape="brick" className="left-[6%] top-10" />
      <ColorBlocks shape="post" className="bottom-10 right-[6%]" />
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-8 sm:py-20">
        <h2 className="font-display text-h2">Start with a free course.</h2>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Button size="lg" asChild data-analytics-label="final-cta-start-free">
            <Link href="/register">Start free</Link>
          </Button>
          <Button variant="outline" size="lg" asChild data-analytics-label="final-cta-browse-catalog">
            <Link href="/courses">Browse the catalog</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

const plans = [
  {
    name: "Free",
    description: "A free account and every course marked free.",
    cta: "Start free",
    href: "/register",
    variant: "default",
  },
  {
    name: "Paid courses",
    description: "Each course shows its own price. Payments are not open yet, so they cannot be bought for now.",
    cta: "Browse courses",
    href: "/courses",
    variant: "outline",
  },
] as const;

export function DetailedPricingSection({ headingAs: Heading = "h2" }: { headingAs?: "h1" | "h2" }) {
  return (
    <section id="pricing" className="relative isolate overflow-hidden">
      <BlockGround />
      <ColorBlocks shape="stepped" className="left-[4%] top-10" />
      <ColorBlocks shape="bar" className="right-[4%] top-12" />
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-8 sm:py-20">
        <Heading className="font-display text-h1">Pricing</Heading>
        <p className="mt-3 text-muted-foreground">Start free. All courses are made by Zapsters.</p>
        <div className="mt-10 grid gap-4 text-left sm:grid-cols-2">
          {plans.map((plan) => (
            <div key={plan.name} className="flex flex-col rounded-lg border border-border bg-card p-6">
              <h2 className="font-display text-h3">{plan.name}</h2>
              <p className="mt-2 flex-1 text-muted-foreground">{plan.description}</p>
              <Button className="mt-6 w-full" variant={plan.variant} asChild>
                <Link href={plan.href}>{plan.cta}</Link>
              </Button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
