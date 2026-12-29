"""Content Engine service — the two routes bucketed "real (trivial)": listing and reading a
course off tables that exist but are currently empty. No video pipeline, no signed manifests,
no enrollment writes here — see `content/routes/course.py` for what's still a 501 stub.
"""

import uuid
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from content.models import Course as CourseRow
from content.repositories.course import (
    DEFAULT_CAREER_TRACK,
    DEFAULT_FORMAT,
    CourseRepository,
)
from content.schemas.course import Course, CourseListResponse, CourseSummary
from platform_core.contracts.content import CourseInstructor, CourseLesson, CourseSection
from platform_core.contracts.identity import IdentityProvider
from platform_core.core.exceptions import ResourceNotFound
from platform_core.core.services.identity import IdentityService


class CourseService:
    def __init__(self, session: AsyncSession, identity: IdentityProvider | None = None) -> None:
        self._session = session
        self._courses = CourseRepository(session)
        self._identity = identity or IdentityService(session)

    async def list_courses(
        self,
        *,
        limit: int = 50,
        offset: int = 0,
        **filters: Any,
    ) -> CourseListResponse:
        """`filters` are `CourseRepository.list_published`'s."""
        rows, total = await self._courses.list_published(limit=limit, offset=offset, **filters)
        enrolled = await self._courses.enrollment_counts([row.id for row in rows])
        ratings = await self._courses.ratings([row.id for row in rows])
        items = []
        for row in rows:
            instructor = await self._identity.get_public_identity(row.instructor_user_id)
            items.append(
                course_summary(
                    row,
                    instructor.display_name if instructor else "",
                    enrolled.get(row.id, 0),
                    ratings.get(row.id, NO_RATING),
                )
            )
        return CourseListResponse(items=items, total=total)

    async def get_course(self, course_id: uuid.UUID) -> Course:
        row = await self._courses.get_published_by_id(course_id)
        if row is None:
            raise ResourceNotFound("Course not found.")

        instructor = await self._identity.get_public_identity(row.instructor_user_id)
        enrolled = await self._courses.enrollment_counts([row.id])
        course = course_contract(row, instructor.display_name if instructor else "")
        rating, count = (await self._courses.ratings([row.id])).get(row.id, NO_RATING)
        return course.model_copy(
            update={
                "enrolled_count": enrolled.get(row.id, 0),
                "rating": rating,
                "review_count": count,
            }
        )


NO_RATING = (0.0, 0)


def course_summary(
    row: CourseRow,
    instructor_name: str,
    enrolled_count: int,
    rating: tuple[float, int] = NO_RATING,
) -> CourseSummary:
    return CourseSummary(
        id=row.id,
        title=row.title,
        subtitle=row.subtitle,
        category=row.category,
        level=row.level,
        rating=rating[0],
        review_count=rating[1],
        price_cents=row.price_cents,
        enrolled_count=enrolled_count,
        estimated_hours=float(row.estimated_hours),
        total_lessons=sum(len(module.lessons) for module in row.modules),
        instructor_name=instructor_name,
        language=row.language,
        format=row.format or DEFAULT_FORMAT,
        career_track=row.career_track or DEFAULT_CAREER_TRACK,
        is_project_based=row.is_project_based,
        certificate_included=row.certificate_included,
    )


def course_contract(
    row: CourseRow, instructor_name: str, *, all_bodies: bool = False
) -> Course:
    """`all_bodies` is for studio responses only: lesson bodies are paid content."""
    syllabus = [
        CourseSection(
            id=module.id,
            title=module.title,
            position=module.position,
            lessons=[
                CourseLesson(
                    id=lesson.id,
                    title=lesson.title,
                    kind=lesson.kind,
                    duration_seconds=lesson.duration_seconds,
                    position=lesson.position,
                    is_preview=lesson.is_preview,
                    # Only free-preview lessons expose their body through the public course
                    # detail. Full lesson content is served enrollment-gated via
                    # GET /lessons/{lesson_id} (slice 02 §2) — the syllabus must not be a
                    # back door past that boundary.
                    preview_body=(
                        lesson.preview_body if all_bodies or lesson.is_preview else None
                    ),
                    has_video=lesson.video_key is not None,
                    has_captions=lesson.captions_key is not None,
                    quiz=lesson.quiz if all_bodies else None,
                    transcript=lesson.transcript if all_bodies else None,
                    chapters=lesson.chapters if all_bodies else None,
                )
                for lesson in sorted(module.lessons, key=lambda item: item.position)
            ],
        )
        for module in sorted(row.modules, key=lambda item: item.position)
    ]

    return Course(
        id=row.id,
        title=row.title,
        subtitle=row.subtitle,
        description=row.description,
        category=row.category,
        level=row.level,
        language=row.language,
        status=row.status,
        submitted_by=row.submitted_by,
        reviewed_by=row.reviewed_by,
        instructor=CourseInstructor(
            id=row.instructor_user_id,
            display_name=instructor_name,
            title="",
        ),
        rating=0.0,
        review_count=0,
        price_cents=row.price_cents,
        enrolled_count=0,
        estimated_hours=float(row.estimated_hours),
        syllabus=syllabus,
        created_at=row.created_at,
        updated_at=row.updated_at,
        format=row.format,
        career_track=row.career_track,
        is_project_based=row.is_project_based,
        certificate_included=row.certificate_included,
    )
