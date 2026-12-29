/** Course reviews boundary. The demo keeps changes in memory for the page load. */
import * as api from "@/lib/api/course-features";
import { AUTH_MODE } from "@/lib/config";
import type { Review, ReviewPage } from "@/lib/contracts/content";
import type { SessionUser } from "@/lib/contracts/session";
import { MOCK_COURSES_BY_ID } from "@/lib/fixtures/seed/courses";
import { MOCK_REVIEWS } from "@/lib/fixtures/seed/reviews";
import { mockEnrollments } from "@/lib/fixtures/seed/store";

const backend = AUTH_MODE === "backend";
const PAGE = 5;

type Row = Review & { course_id: string; user_id?: string };
const rows: Row[] = MOCK_REVIEWS.map((r) => ({
  id: r.id,
  course_id: r.course_id,
  author_name: r.author.name,
  rating: r.rating,
  comment: r.comment,
  date: r.date,
  hidden: false,
}));

export async function getCourseReviews(courseId: string, offset: number, user: SessionUser): Promise<ReviewPage> {
  if (backend) return api.listReviewsFromApi(courseId, offset);
  const staff = ["author", "admin", "super_admin"].includes(user.role);
  const mine = rows.find((r) => r.course_id === courseId && r.user_id === user.id) ?? null;
  const visible = rows.filter((r) => r.course_id === courseId && (staff || !r.hidden));
  const course = MOCK_COURSES_BY_ID.get(courseId);
  return {
    rating: course?.rating ?? 0,
    review_count: course?.review_count ?? 0,
    total: visible.length,
    offset,
    reviews: visible.slice(offset, offset + PAGE).map((r) => ({ ...r })),
    mine: mine && { ...mine },
    can_review: mockEnrollments.has(`${user.id}:${courseId}`),
  };
}

export async function saveReview(courseId: string, rating: number, comment: string, user: SessionUser): Promise<void> {
  if (backend) {
    await api.saveReviewFromApi(courseId, rating, comment);
    return;
  }
  const mine = rows.find((r) => r.course_id === courseId && r.user_id === user.id);
  if (mine) Object.assign(mine, { rating, comment });
  else {
    rows.unshift({
      id: crypto.randomUUID(),
      course_id: courseId,
      user_id: user.id,
      author_name: user.display_name,
      rating,
      comment,
      date: new Date().toISOString(),
      hidden: false,
    });
  }
}

/** Staff only. */
export async function setReviewHidden(reviewId: string, hidden: boolean): Promise<void> {
  if (backend) {
    await api.setReviewHiddenFromApi(reviewId, hidden);
    return;
  }
  const row = rows.find((r) => r.id === reviewId);
  if (row) row.hidden = hidden;
}
