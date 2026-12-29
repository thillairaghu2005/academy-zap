"""Lesson access service (vertical slice 02).

Gate: a learner may read a lesson's content only when the lesson belongs to a published
course the learner is enrolled in. Everything is derived from
the authenticated user — `user_id` never comes from the client (slice 02 §2).
"""

import random
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from commerce.access import is_staff, require_access
from content.models import Course, Lesson
from content.repositories.enrollment import EnrollmentRepository
from content.repositories.progress import ProgressRepository
from content.schemas.lesson import LessonContent
from platform_core.contracts.content import (
    QUIZ_PASS_PCT,
    Quiz,
    QuizView,
    QuizViewOption,
    QuizViewQuestion,
)
from platform_core.core.exceptions import PermissionDenied, ResourceNotFound


def quiz_view(quiz: Quiz) -> QuizView:
    """Answers stripped. Ids are the authored positions, so grading survives the shuffle."""
    questions = [
        QuizViewQuestion(
            id=i,
            prompt=question.prompt,
            multiple=question.multiple,
            options=[QuizViewOption(id=j, text=o.text) for j, o in enumerate(question.options)],
        )
        for i, question in enumerate(quiz.questions)
    ]
    if quiz.shuffle:
        random.shuffle(questions)
        for question in questions:
            random.shuffle(question.options)
    return QuizView(pass_pct=QUIZ_PASS_PCT, questions=questions)


class LessonService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session
        self._lessons = ProgressRepository(session)
        self._enrollments = EnrollmentRepository(session)

    async def get_accessible_lesson(
        self, lesson_id: uuid.UUID, user_id: uuid.UUID
    ) -> tuple[Lesson, Course]:
        """The one access check for a lesson's text and its video."""
        lesson_course = await self._lessons.get_lesson_course(lesson_id)
        if lesson_course is None:
            raise ResourceNotFound("Lesson not found.")
        lesson, course = lesson_course
        if course.status != "published":
            # Same 404 shape as the catalog: existence of an unpublished lesson is not
            # disclosed.
            raise ResourceNotFound("Lesson not found.")
        # Preview lessons are open to any signed-in user; staff review without enrolling.
        if not lesson.is_preview and not await is_staff(self._session, user_id):
            if await self._enrollments.get(course.id, user_id) is None:
                raise PermissionDenied("Enroll in this course to access its lessons.")
            await require_access(
                self._session, user_id, free=course.price_cents == 0, product_id=course.id
            )
        return lesson, course

    async def get_lesson_content(
        self, lesson_id: uuid.UUID, user_id: uuid.UUID
    ) -> LessonContent:
        lesson, _course = await self.get_accessible_lesson(lesson_id, user_id)
        return LessonContent(
            id=lesson.id,
            title=lesson.title,
            kind=lesson.kind,
            duration_seconds=lesson.duration_seconds,
            position=lesson.position,
            is_preview=lesson.is_preview,
            body=lesson.preview_body if lesson.kind == "article" else None,
            transcript=lesson.transcript,
            chapters=lesson.chapters,
            quiz=quiz_view(Quiz.model_validate(lesson.quiz)) if lesson.quiz else None,
        )
