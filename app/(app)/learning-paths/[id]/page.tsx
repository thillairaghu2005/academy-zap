import type { Metadata } from "next";

import { LearningPathDetail } from "@/components/learning/learning-path-detail";
import { getLearningPath } from "@/lib/data/learning-paths";
import { buildMetadata, getSiteUrl } from "@/lib/seo";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { JsonLd } from "@/components/seo/json-ld";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const path = getLearningPath(id);
  if (!path) {
    return buildMetadata({
      title: "Learning Path",
      description: "Explore structured technical learning paths on Zapsters Academy.",
      path: `/learning-paths/${id}`,
      index: false,
    });
  }
  return buildMetadata({
    title: path.title,
    description: path.summary,
    path: `/learning-paths/${id}`,
    keywords: [path.category, path.difficulty, path.role, ...path.skills.slice(0, 4)],
    index: true,
  });
}

export default async function LearningPathPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const path = getLearningPath(resolvedParams.id);
  const origin = getSiteUrl().origin;

  return (
    <>
      {path ? (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "EducationalOccupationalProgram",
            name: path.title,
            description: path.summary,
            educationalProgramMode: "online",
            timeToComplete: `PT${path.estimatedHours}H`,
            provider: {
              "@type": "Organization",
              name: "Zapsters Academy",
              url: origin,
            },
          }}
        />
      ) : null}
      {path ? (
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          <Breadcrumbs
            items={[
              { label: "Learning Paths", href: "/learning-paths" },
              { label: path.title },
            ]}
          />
        </div>
      ) : null}
      <LearningPathDetail id={resolvedParams.id} />
    </>
  );
}
