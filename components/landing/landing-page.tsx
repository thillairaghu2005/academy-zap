"use client";

import * as React from "react";
import Link from "next/link";

import type { CourseSummary } from "@/lib/contracts/content";
import { FeaturedCourseCard } from "@/components/landing/featured-course-card";
import { FilterTabs } from "@/components/landing/filter-tabs";
import { HeroSection } from "@/components/landing/hero-section";
import { MarketingFooter } from "@/components/landing/marketing-footer";
import { MarketingNav } from "@/components/landing/marketing-nav";
import { PersonalizedHero } from "@/components/landing/personalized-hero";
import { FaqSection } from "@/components/landing/premium-sections";
import { useSession } from "@/components/providers/session-provider";
import { ErrorState } from "@/components/shared/error-state";
import { MobileCtaBar } from "@/components/shared/mobile-cta-bar";
import { Button } from "@/components/ui/button";
import { listLearningPaths } from "@/lib/data/learning-paths";

export interface LandingPageProps {
  courses: CourseSummary[];
  catalogUnavailable?: boolean;
}

function SectionHeading({ title, href, action }: { title: string; href: string; action: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      <Button variant="outline" asChild>
        <Link href={href}>{action}</Link>
      </Button>
    </div>
  );
}

function LandingSections({ courses, catalogUnavailable = false }: LandingPageProps) {
  const [activeCategory, setActiveCategory] = React.useState("all");
  const tracks = [
    { value: "all", label: "All" },
    ...[...new Set(courses.map((c) => c.category))].map((c) => ({ value: c, label: c })),
  ];
  const filteredCourses = courses
    .filter((c) => activeCategory === "all" || c.category === activeCategory)
    .slice(0, 8);
  const featuredPaths = React.useMemo(() => listLearningPaths(false).slice(0, 3), []);

  return (
    <>
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <SectionHeading title="Learning paths" href="/learning-paths" action="All learning paths" />
        <div className="grid gap-4 md:grid-cols-3">
          {featuredPaths.map((path) => (
            <Link
              key={path.id}
              href={`/learning-paths/${path.id}`}
              className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-6 transition-colors hover:border-border-strong motion-reduce:transition-none"
            >
              <span className="text-xs text-muted-foreground">{path.role}</span>
              <h3 className="font-display text-lg font-semibold">{path.title}</h3>
              <p className="line-clamp-2 text-sm text-muted-foreground">{path.summary}</p>
              <p className="mt-auto pt-2 text-xs capitalize text-muted-foreground">
                {path.difficulty} · {path.estimatedHours}h · {path.stages.length} stages
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-20">
        <SectionHeading title="Courses" href="/courses" action="All courses" />
        {catalogUnavailable ? (
          <ErrorState
            title="Course catalog unavailable"
            message="The catalog could not be reached. Retry shortly to request the latest courses."
          />
        ) : (
          <>
            <FilterTabs tabs={tracks} value={activeCategory} onChange={setActiveCategory} label="Filter courses by track" />
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {filteredCourses.map((course) => (
                <FeaturedCourseCard key={course.id} course={course} />
              ))}
            </div>
          </>
        )}
      </section>
    </>
  );
}

export function LandingPage({ courses, catalogUnavailable = false }: LandingPageProps) {
  const { user, isLoading } = useSession();
  return (
    <div className="min-h-dvh overflow-x-hidden bg-background">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <MarketingNav />
      <main id="main-content">
        {user ? <PersonalizedHero /> : <HeroSection />}
        <LandingSections courses={courses} catalogUnavailable={catalogUnavailable} />
        <FaqSection />
      </main>
      <MarketingFooter />
      {isLoading || user ? null : <MobileCtaBar analyticsLabel="landing" />}
    </div>
  );
}
