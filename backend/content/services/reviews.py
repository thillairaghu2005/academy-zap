"""Course ratings: one per enrolled learner. Staff can hide one, which is audited."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from commerce.access import is_staff, require_access
from content.models import Course, CourseReview
from content.repositories.course import CourseRepository
from content.repositories.enrollment import EnrollmentRepository
from content.services.course import NO_RATING
from platform_core.contracts.content import Review, ReviewInput, ReviewPage
from platform_core.core.exceptions import PermissionDenied, ResourceNotFound
from platform_core.core.services.audit_log import AuditLogService
from platform_core.core.services.identity import IdentityService


class ReviewService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session
        self._courses = CourseRepository(session)

    async def _course(self, course_id: uuid.UUID) -> Course:
        course = await self._courses.get_published_by_id(course_id)
        if course is None:
            raise ResourceNotFound("Course not found.")
        return course

    async def _contract(self, row: CourseReview) -> Review:
        author = await IdentityService(self._session).get_public_identity(row.user_id)
        return Review(
            id=row.id,
            author_name=author.display_name if author else "",
            rating=row.rating,
            comment=row.comment,
            date=row.created_at,
            hidden=row.hidden,
        )

    async def page(
        self, course_id: uuid.UUID, user_id: uuid.UUID, offset: int, limit: int
    ) -> ReviewPage:
        await self._course(course_id)
        conditions = [CourseReview.course_id == course_id]
        if not await is_staff(self._session, user_id):
            conditions.append(CourseReview.hidden.is_(False))
        total = await self._session.scalar(select(func.count(CourseReview.id)).where(*conditions))
        rows = await self._session.scalars(
            select(CourseReview)
            .where(*conditions)
            .order_by(CourseReview.created_at.desc(), CourseReview.id)
            .offset(offset)
            .limit(limit)
        )
        mine = await self._mine(course_id, user_id)
        rating, count = (await self._courses.ratings([course_id])).get(course_id, NO_RATING)
        return ReviewPage(
            rating=rating,
            review_count=count,
            total=total or 0,
            offset=offset,
            reviews=[await self._contract(row) for row in rows.all()],
            mine=await self._contract(mine) if mine else None,
            can_review=await EnrollmentRepository(self._session).get(course_id, user_id)
            is not None,
        )

    async def _mine(self, course_id: uuid.UUID, user_id: uuid.UUID) -> CourseReview | None:
        row: CourseReview | None = await self._session.scalar(
            select(CourseReview)
            .where(CourseReview.course_id == course_id, CourseReview.user_id == user_id)
            .execution_options(populate_existing=True)
        )
        return row

    async def save(self, course_id: uuid.UUID, user_id: uuid.UUID, data: ReviewInput) -> Review:
        course = await self._course(course_id)
        if await EnrollmentRepository(self._session).get(course_id, user_id) is None:
            raise PermissionDenied("Enroll in this course to review it.")
        await require_access(
            self._session, user_id, free=course.price_cents == 0, product_id=course.id
        )
        # An edit keeps `hidden`: rewriting a review does not undo moderation.
        await self._session.execute(
            insert(CourseReview)
            .values(course_id=course_id, user_id=user_id, **data.model_dump())
            .on_conflict_do_update(constraint="uq_course_review_user", set_=data.model_dump())
        )
        await self._session.commit()
        row = await self._mine(course_id, user_id)
        assert row is not None
        return await self._contract(row)

    async def set_hidden(self, review_id: uuid.UUID, hidden: bool, actor_id: uuid.UUID) -> Review:
        row = await self._session.get(CourseReview, review_id)
        if row is None:
            raise ResourceNotFound("Review not found.")
        row.hidden = hidden
        # record() commits both.
        await AuditLogService(self._session).record(
            actor_user_id=actor_id,
            action="review.hide" if hidden else "review.unhide",
            resource_type="course_review",
            resource_id=str(review_id),
        )
        return await self._contract(row)
