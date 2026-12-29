import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from commerce.access import require_access
from content.models import Course, Enrollment, Lesson, LessonProgress
from content.repositories.course import CourseRepository
from content.repositories.enrollment import EnrollmentRepository
from content.repositories.progress import ProgressRepository
from content.schemas.progress import CourseProgress, LessonProgressInput, MyLearningItem
from content.services.course import NO_RATING, course_summary
from platform_core.contracts.content import Enrollment as EnrollmentContract
from platform_core.core.exceptions import ResourceNotFound, UnprocessableEntity
from platform_core.core.redis import AsyncRedis
from platform_core.core.services.identity import IdentityService
from platform_core.events.schema import CourseCompletedEvent


def _enrollment_contract(row: Enrollment) -> EnrollmentContract:
    return EnrollmentContract(
        course_id=row.course_id,
        user_id=row.user_id,
        status=row.status,
        progress_pct=float(row.progress_pct),
        last_lesson_id=row.last_lesson_id,
        last_position_seconds=row.last_position_seconds,
        enrolled_at=row.enrolled_at,
        updated_at=row.updated_at,
    )


class EnrollmentService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session
        self._courses = CourseRepository(session)
        self._enrollments = EnrollmentRepository(session)

    async def list_my_learning(
        self, user_id: uuid.UUID
    ) -> list[MyLearningItem]:
        identity = IdentityService(self._session)
        items: list[MyLearningItem] = []
        enrollments = await self._enrollments.list_for_user(user_id)
        enrolled = await self._courses.enrollment_counts([row.course_id for row in enrollments])
        ratings = await self._courses.ratings([row.course_id for row in enrollments])
        for enrollment in enrollments:
            course = await self._courses.get_published_by_id(enrollment.course_id)
            if course is None:
                continue
            instructor = await identity.get_public_identity(course.instructor_user_id)
            items.append(
                MyLearningItem(
                    enrollment=_enrollment_contract(enrollment),
                    course=course_summary(
                        course,
                        instructor.display_name if instructor else "",
                        enrolled.get(course.id, 0),
                        ratings.get(course.id, NO_RATING),
                    ),
                )
            )
        return items

    async def enroll(
        self, course_id: uuid.UUID, user_id: uuid.UUID
    ) -> EnrollmentContract:
        await self._session.execute(
            select(
                func.pg_advisory_xact_lock(
                    func.hashtextextended(f"enroll:{course_id}:{user_id}", 0)
                )
            )
        )
        course = await self._courses.get_published_by_id(course_id)
        if course is None:
            raise ResourceNotFound("Course not found.")
        await require_access(
            self._session, user_id, free=course.price_cents == 0, product_id=course.id
        )
        existing = await self._enrollments.get(course_id, user_id)
        if existing is not None:
            return _enrollment_contract(existing)
        first_lesson = next(
            (
                lesson
                for module in sorted(course.modules, key=lambda item: item.position)
                for lesson in sorted(module.lessons, key=lambda item: item.position)
            ),
            None,
        )
        row = await self._enrollments.create(
            Enrollment(
                course_id=course_id,
                user_id=user_id,
                last_lesson_id=first_lesson.id if first_lesson else None,
            )
        )
        await self._session.commit()
        return _enrollment_contract(row)


class ProgressService:
    def __init__(self, session: AsyncSession, redis: AsyncRedis | None = None) -> None:
        self._session = session
        self._redis = redis
        self._courses = CourseRepository(session)
        self._enrollments = EnrollmentRepository(session)
        self._progress = ProgressRepository(session)

    async def get_progress(
        self, course_id: uuid.UUID, user_id: uuid.UUID
    ) -> CourseProgress:
        course = await self._courses.get_published_by_id(course_id)
        if course is None:
            raise ResourceNotFound("Course not found.")
        enrollment = await self._enrollments.get(course_id, user_id)
        if enrollment is None:
            return CourseProgress(enrollment=None, completed_lesson_ids=[])
        await require_access(
            self._session, user_id, free=course.price_cents == 0, product_id=course.id
        )
        return CourseProgress(
            enrollment=_enrollment_contract(enrollment),
            completed_lesson_ids=await self._progress.completed_lesson_ids(course_id, user_id),
        )

    async def record_lesson_progress(
        self,
        lesson_id: uuid.UUID,
        user_id: uuid.UUID,
        data: LessonProgressInput,
    ) -> CourseProgress:
        lesson_course = await self._progress.get_lesson_course(lesson_id)
        if lesson_course is None:
            raise ResourceNotFound("Lesson not found.")
        lesson, course = lesson_course
        if course.status != "published":
            raise ResourceNotFound("Lesson not found.")
        if lesson.kind == "quiz":
            # Only a passing submission completes a quiz.
            raise UnprocessableEntity("Submit the quiz to complete it.")
        return await self.save_position(lesson, course, user_id, data.position_seconds)

    async def save_position(
        self, lesson: Lesson, course: Course, user_id: uuid.UUID, position_seconds: int
    ) -> CourseProgress:
        """Writes progress and completes the lesson and course. The caller has checked that the
        lesson is published and that this kind of report may complete it."""
        lesson_id = lesson.id
        enrollment = await self._enrollments.get(course.id, user_id, for_update=True)
        if enrollment is None:
            raise ResourceNotFound("Enrollment not found.")
        await require_access(
            self._session, user_id, free=course.price_cents == 0, product_id=course.id
        )
        duration = max(1, lesson.duration_seconds)
        # Slice 02 §5/§6: the server rejects progress beyond the lesson's duration instead of
        # clamping, so a client can never jump past the end to force a completion.
        if position_seconds > duration:
            raise UnprocessableEntity("Progress cannot exceed the lesson duration.")
        progress = await self._progress.get_lesson_progress(lesson_id, user_id)
        # Idempotent no-op: a report that does not advance the stored position can change no
        # completion state, so skip the write entirely (slice 02 §6 — no polling-write churn).
        # Except a full-length report on an unfinished course: after staff remove a lesson or
        # shorten a video, that is what brings the enrollment up to date.
        if (
            progress is not None
            and position_seconds <= progress.last_position_seconds
            and (position_seconds < duration or enrollment.status == "completed")
        ):
            return await self.get_progress(course.id, user_id)
        now = datetime.now(UTC)
        completed = position_seconds >= duration
        progress_pct = min(100, round(position_seconds / duration * 100, 2))
        if progress is None:
            progress = LessonProgress(
                lesson_id=lesson_id,
                user_id=user_id,
                progress_pct=progress_pct,
                last_position_seconds=position_seconds,
                completed_at=now if completed else None,
            )
            self._session.add(progress)
        else:
            progress.last_position_seconds = max(
                progress.last_position_seconds, position_seconds
            )
            progress.progress_pct = max(float(progress.progress_pct), progress_pct)
            if completed and progress.completed_at is None:
                progress.completed_at = now
        await self._session.flush()
        completed_ids = await self._progress.completed_lesson_ids(course.id, user_id)
        total_lessons = await self._progress.count_lessons(course.id)
        enrollment.progress_pct = (
            round(len(completed_ids) / total_lessons * 100, 2) if total_lessons else 0
        )
        was_completed = enrollment.status == "completed"
        enrollment.status = (
            "completed" if total_lessons and len(completed_ids) == total_lessons else "active"
        )
        enrollment.last_lesson_id = lesson_id
        enrollment.last_position_seconds = progress.last_position_seconds
        await self._session.flush()
        await self._session.flush()

        if enrollment.status == "completed" and not was_completed:
            event = CourseCompletedEvent(
                user_id=user_id,
                idempotency_key=f"course.completed:{course.id}:{user_id}",
                session_fingerprint=f"auth:{user_id}",
                course_id=course.id,
                category=course.category,
                time_spent_seconds=max(
                    0, int((datetime.now(UTC) - enrollment.enrolled_at).total_seconds())
                ),
                completion_pct=100.0,
                payload={
                    "content_duration_seconds": await self._progress.total_lesson_duration(
                        course.id
                    )
                },
            )
            from platform_core.events.models import OutboxEvent
            self._session.add(
                OutboxEvent(
                    event_type=event.event_type,
                    payload=event.model_dump(mode="json"),
                    idempotency_key=event.idempotency_key,
                )
            )

        await self._session.commit()

        return await self.get_progress(course.id, user_id)
