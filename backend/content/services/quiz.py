"""Server-side grading. A passing submission is the only thing that completes a quiz lesson."""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from commerce.access import require_access
from content.repositories.enrollment import EnrollmentRepository
from content.services.enrollment import ProgressService
from content.services.lesson import LessonService
from platform_core.contracts.content import (
    QUIZ_PASS_PCT,
    Quiz,
    QuizOptionResult,
    QuizQuestionResult,
    QuizResult,
    QuizSubmission,
)
from platform_core.core.exceptions import ResourceNotFound, UnprocessableEntity
from platform_core.core.redis import AsyncRedis


def grade(quiz: Quiz, answers: list[list[int]]) -> QuizResult:
    if len(answers) != len(quiz.questions):
        raise UnprocessableEntity("Answer every question.")
    right = []
    for question, chosen in zip(quiz.questions, answers, strict=True):
        if not chosen or not set(chosen) <= set(range(len(question.options))):
            raise UnprocessableEntity("Answer every question.")
        right.append(set(chosen) == {i for i, o in enumerate(question.options) if o.correct})
    score = 100 * sum(right) // len(right)
    passed = score >= QUIZ_PASS_PCT
    return QuizResult(
        passed=passed,
        score_pct=score,
        questions=[
            QuizQuestionResult(
                id=i,
                correct=right[i],
                options=[
                    QuizOptionResult(id=j, correct=o.correct, explanation=o.explanation)
                    for j, o in enumerate(question.options)
                    # A failed attempt must not hand over the answers for the retry.
                    if passed or j in answers[i]
                ],
            )
            for i, question in enumerate(quiz.questions)
        ],
    )


class QuizService:
    def __init__(self, session: AsyncSession, redis: AsyncRedis) -> None:
        self._session = session
        self._redis = redis

    async def submit(
        self, lesson_id: uuid.UUID, user_id: uuid.UUID, data: QuizSubmission
    ) -> QuizResult:
        lesson, course = await LessonService(self._session).get_accessible_lesson(
            lesson_id, user_id
        )
        if lesson.kind != "quiz" or not lesson.quiz:
            raise ResourceNotFound("This lesson has no quiz.")
        result = grade(Quiz.model_validate(lesson.quiz), data.answers)
        # Previews and staff can take a quiz without enrolling; nothing is recorded then.
        if result.passed and await EnrollmentRepository(self._session).get(course.id, user_id):
            await require_access(
                self._session, user_id, free=course.price_cents == 0, product_id=course.id
            )
            await ProgressService(self._session, self._redis).save_position(
                lesson, course, user_id, 1
            )
        return result
