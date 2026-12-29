import uuid
from typing import Any

from sqlalchemy import ColumnElement, UnaryExpression, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from content.models import Course, CourseReview, Enrollment, Module

DEFAULT_FORMAT = "video"
DEFAULT_CAREER_TRACK = "web_development"


class CourseRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def list_published(
        self,
        *,
        limit: int = 50,
        offset: int = 0,
        q: str | None = None,
        category: str | None = None,
        level: str | None = None,
        price: str | None = None,
        format: str | None = None,
        career_track: str | None = None,
        project_based: bool = False,
        certificate: bool = False,
        sort: str = "newest",
    ) -> tuple[list[Course], int]:
        conditions: list[ColumnElement[bool]] = [Course.status == "published"]
        if q and q.strip():
            conditions.append(
                or_(
                    *(
                        column.icontains(q.strip(), autoescape=True)
                        for column in (Course.title, Course.subtitle, Course.category)
                    )
                )
            )
        if category:
            conditions.append(Course.category == category)
        if level:
            conditions.append(Course.level == level)
        if price:
            free = Course.price_cents == 0
            conditions.append(free if price == "free" else Course.price_cents > 0)
        # NULLs filter as the value the card shows for them (CourseService `course_summary`).
        if format:
            conditions.append(func.coalesce(Course.format, DEFAULT_FORMAT) == format)
        if career_track:
            conditions.append(
                func.coalesce(Course.career_track, DEFAULT_CAREER_TRACK) == career_track
            )
        if project_based:
            conditions.append(Course.is_project_based.is_(True))
        if certificate:
            conditions.append(Course.certificate_included.is_(True))

        order: list[UnaryExpression[Any]] = [Course.created_at.desc(), Course.id.asc()]
        if sort == "popular":
            enrolled = (
                select(func.count())
                .where(Enrollment.course_id == Course.id)
                .correlate(Course)
                .scalar_subquery()
            )
            order.insert(0, enrolled.desc())
        elif sort == "shortest":
            order.insert(0, Course.estimated_hours.asc())

        total = (
            await self._session.execute(select(func.count(Course.id)).where(*conditions))
        ).scalar_one()
        result = await self._session.execute(
            select(Course)
            .where(*conditions)
            .order_by(*order)
            .limit(limit)
            .offset(offset)
            .options(selectinload(Course.modules).selectinload(Module.lessons))
        )
        return list(result.scalars().all()), total

    async def enrollment_counts(self, course_ids: list[uuid.UUID]) -> dict[uuid.UUID, int]:
        """Courses nobody has enrolled in are absent."""
        result = await self._session.execute(
            select(Enrollment.course_id, func.count())
            .where(Enrollment.course_id.in_(course_ids))
            .group_by(Enrollment.course_id)
        )
        return {course_id: count for course_id, count in result.tuples()}

    async def ratings(self, course_ids: list[uuid.UUID]) -> dict[uuid.UUID, tuple[float, int]]:
        """(average, count) over visible reviews. Unreviewed courses are absent."""
        result = await self._session.execute(
            select(CourseReview.course_id, func.avg(CourseReview.rating), func.count())
            .where(CourseReview.course_id.in_(course_ids), CourseReview.hidden.is_(False))
            .group_by(CourseReview.course_id)
        )
        return {cid: (round(float(avg), 2), count) for cid, avg, count in result.tuples()}

    async def get_by_id(self, course_id: uuid.UUID) -> Course | None:
        return await self._get_by_id(course_id, published_only=False)

    async def get_published_by_id(
        self, course_id: uuid.UUID
    ) -> Course | None:
        return await self._get_by_id(course_id, published_only=True)

    async def _get_by_id(
        self,
        course_id: uuid.UUID,
        *,
        published_only: bool,
    ) -> Course | None:
        conditions = [Course.id == course_id]
        if published_only:
            conditions.append(Course.status == "published")
        result = await self._session.execute(
            select(Course)
            .where(*conditions)
            .options(selectinload(Course.modules).selectinload(Module.lessons))
        )
        return result.scalar_one_or_none()
