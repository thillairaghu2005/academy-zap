"""Staff only: authoring and the manual grading queue. The one place answer keys are served."""

import re
import uuid
from typing import cast

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from assessments.grading import finalize_if_graded, record_grade
from assessments.models import Assessment, AssessmentSubmission, Question
from assessments.repositories.assessment import AssessmentRepository
from assessments.repositories.attempt import AttemptRepository
from content.read_api import get_course
from judge import hooks as judge
from platform_core.contracts import assessments as contracts
from platform_core.core.exceptions import ConflictError, ResourceNotFound, UnprocessableEntity
from platform_core.core.models.user import User
from platform_core.core.services.audit_log import AuditLogService


class AssessmentAuthoringService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session
        self._repo = AssessmentRepository(session)
        self._attempts = AttemptRepository(session)

    async def list_all(self) -> list[contracts.AdminAssessment]:
        return [_contract(row) for row in await self._repo.list_all()]

    async def create(
        self, data: contracts.AssessmentInput, actor_id: uuid.UUID
    ) -> contracts.AdminAssessment:
        base = re.sub(r"[^a-z0-9]+", "-", data.title.lower()).strip("-")[:100] or "assessment"
        row = Assessment(
            id=uuid.uuid4(),
            slug=f"{base}-{uuid.uuid4().hex[:6]}",
            status="draft",
            version=1,
            questions=[],
        )
        await self._apply(row, data)
        self._session.add(row)
        return await self._save(row, actor_id, "assessment.create")

    async def update(
        self, assessment_id: uuid.UUID, data: contracts.AssessmentInput, actor_id: uuid.UUID
    ) -> contracts.AdminAssessment:
        row = await self._load(assessment_id)
        # Attempts point at question ids and were scored on their points.
        before = {(q.id, q.type, q.difficulty) for q in row.questions}
        after = {(q.id, q.type, q.difficulty) for q in data.questions}
        if before != after and await self._has_attempts(assessment_id):
            raise ConflictError(
                "Learners have attempted this: questions cannot be added, removed or re-typed, "
                "and difficulty cannot change."
            )
        await self._apply(row, data)
        if row.status == "published":
            _check_publishable(row)
        row.version += 1
        return await self._save(row, actor_id, "assessment.update")

    async def set_published(
        self, assessment_id: uuid.UUID, published: bool, actor_id: uuid.UUID
    ) -> contracts.AdminAssessment:
        row = await self._load(assessment_id)
        if published:
            _check_publishable(row)
        row.status = "published" if published else "draft"
        action = "assessment.publish" if published else "assessment.unpublish"
        return await self._save(row, actor_id, action)

    async def pending_reviews(self) -> list[contracts.PendingReview]:
        reviews: list[contracts.PendingReview] = []
        for attempt in await self._attempts.list_pending():
            assessment = await self._repo.get_by_id(attempt.assessment_id)
            learner = await self._session.get(User, attempt.user_id)
            if assessment is None or attempt.submitted_at is None:
                continue
            questions = {str(q.id): q for q in assessment.questions}
            for answer in attempt.question_level_answers:
                question = questions.get(str(answer["question_id"]))
                if question is None or not await self._needs_staff(answer):
                    continue
                reviews.append(
                    contracts.PendingReview(
                        attempt_id=attempt.attempt_id,
                        question_id=question.id,
                        assessment_title=assessment.title,
                        learner_name=learner.display_name if learner else "Unknown",
                        type=question.type,
                        prompt=question.prompt,
                        answer=str(answer.get("text") or answer.get("source_code") or ""),
                        accepted_answers=question.accepted_answers or []
                        if question.type == "short_answer"
                        else [],
                        submitted_at=attempt.submitted_at,
                    )
                )
        return reviews

    async def grade(
        self, attempt_id: uuid.UUID, question_id: uuid.UUID, correct: bool, actor_id: uuid.UUID
    ) -> None:
        attempt: AssessmentSubmission | None = await self._attempts.get(attempt_id, for_update=True)
        if attempt is None:
            raise ResourceNotFound("Assessment attempt not found.")
        assessment = await self._repo.get_by_id(attempt.assessment_id)
        answer = next(
            (
                a
                for a in attempt.question_level_answers
                if a["question_id"] == str(question_id)
            ),
            None,
        )
        if (
            assessment is None
            or answer is None
            or attempt.status != "pending"
            or not await self._needs_staff(answer)
            or not record_grade(attempt, assessment, question_id, correct)
        ):
            raise ConflictError("This answer is not waiting for manual grading.")
        finalize_if_graded(self._session, attempt, assessment)
        # `record` commits, so the grade, the event and the audit row land together.
        await AuditLogService(self._session).record(
            actor_user_id=actor_id,
            action="assessment.grade",
            resource_type="assessment_attempt",
            resource_id=str(attempt_id),
            context={"question_id": str(question_id), "correct": correct},
        )

    async def _needs_staff(self, answer: dict[str, object]) -> bool:
        """Short answers that matched nothing, and code the judge gave up on."""
        if answer["correct"] is not None:
            return False
        submission_id = answer.get("judge_submission_id")
        if submission_id is None:
            return True
        status = await judge.submission_status(self._session, uuid.UUID(str(submission_id)))
        return status in (None, "error")

    async def _has_attempts(self, assessment_id: uuid.UUID) -> bool:
        found = await self._session.scalar(
            select(AssessmentSubmission.attempt_id)
            .where(AssessmentSubmission.assessment_id == assessment_id)
            .limit(1)
        )
        return found is not None

    async def _load(self, assessment_id: uuid.UUID) -> Assessment:
        row = await self._repo.get_by_id(assessment_id)
        if row is None:
            raise ResourceNotFound("Assessment not found.")
        return row

    async def _apply(self, row: Assessment, data: contracts.AssessmentInput) -> None:
        if data.course_id is None or await get_course(self._session, data.course_id) is None:
            raise UnprocessableEntity("Pick an existing course.")
        for field, value in data.model_dump(exclude={"questions"}).items():
            setattr(row, field, value)
        existing = {q.id: q for q in row.questions}
        questions: list[Question] = []
        for position, item in enumerate(data.questions):
            if item.id is not None and item.id not in existing:
                raise UnprocessableEntity("Unknown question id.")
            question = existing.pop(item.id) if item.id else Question(id=uuid.uuid4())
            if item.type == "code":
                assert item.problem_id is not None
                if not await judge.has_hidden_cases(self._session, item.problem_id):
                    raise UnprocessableEntity("That judge problem has no hidden test cases.")
            question.type = item.type
            question.difficulty = item.difficulty
            question.prompt = item.prompt
            question.domain = item.domain.strip()
            question.explanation = item.explanation
            question.position = position
            question.options = item.options if item.type == "mcq" else None
            question.accepted_answers = (
                [str(item.correct_option)]
                if item.type == "mcq"
                else item.accepted_answers
                if item.type == "short_answer"
                else None
            )
            question.problem_id = item.problem_id if item.type == "code" else None
            question.starter_code = item.starter_code if item.type == "code" else None
            questions.append(question)
        row.questions = questions

    async def _save(
        self, row: Assessment, actor_id: uuid.UUID, action: str
    ) -> contracts.AdminAssessment:
        await self._session.flush()
        await AuditLogService(self._session).record(
            actor_user_id=actor_id,
            action=action,
            resource_type="assessment",
            resource_id=str(row.id),
        )
        return _contract(row)


def _check_publishable(row: Assessment) -> None:
    if not row.questions:
        raise UnprocessableEntity("Add at least one question before publishing.")


def _contract(row: Assessment) -> contracts.AdminAssessment:
    return contracts.AdminAssessment.model_construct(
        id=row.id,
        slug=row.slug,
        status=row.status,
        title=row.title,
        category=row.category,
        description=row.description,
        course_id=row.course_id,
        estimated_minutes=row.estimated_minutes,
        attempts_allowed=row.attempts_allowed,
        passing_percent=float(row.passing_percent),
        # model_construct: rows seeded before authoring need not satisfy the input rules.
        questions=[
            contracts.QuestionInput.model_construct(
                id=q.id,
                type=cast(contracts.QuestionType, q.type),
                difficulty=cast(contracts.QuestionDifficulty, q.difficulty),
                prompt=q.prompt,
                domain=q.domain,
                explanation=q.explanation,
                options=q.options or [],
                correct_option=int(q.accepted_answers[0])
                if q.type == "mcq" and q.accepted_answers
                else None,
                accepted_answers=(q.accepted_answers or []) if q.type == "short_answer" else [],
                problem_id=q.problem_id,
                starter_code=q.starter_code or "",
            )
            for q in row.questions
        ],
    )
