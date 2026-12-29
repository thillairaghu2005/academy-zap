import { searchFromApi } from "@/lib/api/learner";
import type { UnifiedSearchHit, UnifiedSearchResponse } from "@/lib/contracts/search";
import { AUTH_MODE } from "@/lib/config";
import { isAvailable } from "@/lib/features";
import { searchAll as searchDemo } from "@/lib/fixtures/services/search";

const PAGES = [
  ["/dashboard", "Dashboard"],
  ["/my-learning", "My learning"],
  ["/courses", "Courses"],
  ["/learning-paths", "Learning paths"],
  ["/judge", "Coding problems"],
  ["/internships", "Internships"],
  ["/saved", "Saved"],
  ["/notes", "Notes"],
  ["/calendar", "Calendar"],
  ["/certificates", "Certificates"],
  ["/rank", "Rank and badges"],
  ["/profile", "Profile"],
  ["/settings", "Settings"],
  ["/support", "Support"],
] as const;

function pageHits(query: string): UnifiedSearchHit[] {
  const term = query.trim().toLowerCase();
  if (!term) return [];
  return PAGES.filter(([href, title]) => isAvailable(href) && title.toLowerCase().includes(term)).map(([href, title]) => ({
    id: href,
    kind: "page",
    title,
    description: "",
    href,
    meta: "Page",
  }));
}

/** Published courses, lessons the user may open, published problems, and pages. */
export async function searchAll(query = ""): Promise<UnifiedSearchResponse> {
  const pages = pageHits(query);
  if (AUTH_MODE !== "backend") {
    const demo = await searchDemo(query);
    return {
      ...demo,
      hits: [...pages, ...demo.hits],
      estimatedTotalHits: demo.estimatedTotalHits + pages.length,
    };
  }
  const found = (await searchFromApi(query)).map((hit): UnifiedSearchHit => ({
    ...hit,
    description: "",
  }));
  const hits = [...pages, ...found];
  return { hits, query, processingTimeMs: 0, limit: hits.length, offset: 0, estimatedTotalHits: hits.length };
}
