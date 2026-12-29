import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from assessments.grading import finalize_if_graded, matches, points
from assessments.models import Assessment as AssessmentModel
from assessments.models import AssessmentSubmission, Question
from assessments.repositories.assessment import AssessmentRepository
from assessments.repositories.attempt import AttemptRepository
from assessments.schemas.attempt import (
    AssessmentResult,
    SubmitAnswer,
    TelemetryInput,
)
from assessments.services.access import get_accessible_assessment
from judge import hooks as judge
from platform_core.contracts.assessments import (
    AssessmentAttempt,
    AssessmentAttemptSummary,
    AttemptAnswer,
    AttemptResult,
    ComboState,
    DomainScore,
    GradeResult,
    ResultQuestion,
)
from platform_core.core.exceptions import ConflictError, ResourceNotFound
from platform_core.core.redis import AsyncRedis


def _answers(row: AssessmentSubmission) -> list[AttemptAnswer]:
    return [
        AttemptAnswer(
            question_id=uuid.UUID(str(answer["question_id"])),
            correct=None if answer["correct"] is None else bool(answer["correct"]),
            score=float(str(answer["score"])),
            submitted_at=datetime.fromisoformat(str(answer["submitted_at"])),
        )
        for answer in row.question_level_answers
    ]


def _attempt_contract(row: AssessmentSubmission, assessment: AssessmentModel) -> AssessmentAttempt:
    total_score = sum(points(question.difficulty) for question in assessment.questions)
    return AssessmentAttempt(
        attempt_id=row.attempt_id,
        assessment_id=row.assessment_id,
        user_id=row.user_id,
        status=row.status,
        attempt_number=row.attempt_number,
        started_at=row.started_at,
        expires_at=row.expires_at,
        answers=_answers(row),
        score=float(row.score),
        integrity_flags=row.integrity_flags,
        submitted_at=row.submitted_at,
        total_score=total_score,
        passed=(
            row.status == "submitted"
            and total_score > 0
            and float(row.score) / total_score * 100 >= float(assessment.passing_percent)
        ),
    )


class AttemptService:
    def __init__(self, session: AsyncSession, redis: AsyncRedis | None = None) -> None:
        self._session = session
        self._redis = redis
        self._assessments = AssessmentRepository(session)
        self._attempts = AttemptRepository(session)

    async def start(
        self, assessment_id: uuid.UUID, user_id: uuid.UUID
    ) -> AssessmentAttempt:
        # Slice 03 §2/§4: attempt creation is gated on publication, course
        # publication, and enrollment — never reachable by guessing an id.
        assessment = await get_accessible_assessment(
            self._session, assessment_id, user_id
        )
        await self._session.execute(
            select(
                func.pg_advisory_xact_lock(
                    func.hashtextextended(f"attempt:{assessment_id}:{user_id}", 0)
                )
            )
        )
        count = await self._attempts.count_for_user(assessment_id, user_id)
        if count >= assessment.attempts_allowed:
            raise ConflictError("You have used all attempts for this assessment.")
        now = datetime.now(UTC)
        row = await self._attempts.create(
            AssessmentSubmission(
                assessment_id=assessment_id,
                user_id=user_id,
                attempt_number=count + 1,
                started_at=now,
                expires_at=now + timedelta(minutes=max(1, assessment.estimated_minutes)),
            )
        )
        await self._session.commit()
        return _attempt_contract(row, assessment)

    async def get(self, attempt_id: uuid.UUID, user_id: uuid.UUID) -> AssessmentAttempt:
        row = await self._attempts.get(attempt_id, for_update=True)
        if row is None or row.user_id != user_id:
            raise ResourceNotFound("Assessment attempt not found.")
        assessment = await self._assessments.get_by_id(row.assessment_id)
        if assessment is None:
            raise ResourceNotFound("Assessment not found.")
        if row.status == "in_progress" and datetime.now(UTC) >= row.expires_at:
            row.status = "expired"
            row.submitted_at = datetime.now(UTC)
            await self._session.commit()
        return _attempt_contract(row, assessment)

    async def list(
        self, assessment_id: uuid.UUID, user_id: uuid.UUID
    ) -> list[AssessmentAttemptSummary]:
        assessment = await self._assessments.get_by_id(assessment_id)
        if assessment is None:
            raise ResourceNotFound("Assessment not found.")
        rows = await self._attempts.list_for_user(assessment_id, user_id)
        total_score = sum(points(question.difficulty) for question in assessment.questions)
        return [
            AssessmentAttemptSummary(
                attempt_id=row.attempt_id,
                attempt_number=row.attempt_number,
                status=row.status,
                score=float(row.score),
                passed=(
                    row.status == "submitted"
                    and total_score > 0
                    and float(row.score) / total_score * 100 >= float(assessment.passing_percent)
                ),
                correct_count=sum(1 for answer in row.question_level_answers if answer["correct"]),
                question_count=len(assessment.questions),
                max_combo=self._best_combo(row),
                submitted_at=row.submitted_at,
            )
            for row in rows
        ]

    async def submit_answer(
        self, attempt_id: uuid.UUID, user_id: uuid.UUID, data: SubmitAnswer
    ) -> GradeResult:
        row = await self._attempts.get(attempt_id, for_update=True)
        if row is None or row.user_id != user_id:
            raise ResourceNotFound("Assessment attempt not found.")
        await self._ensure_open(row)
        await get_accessible_assessment(self._session, row.assessment_id, user_id)
        if any(
            answer["question_id"] == str(data.question_id) for answer in row.question_level_answers
        ):
            raise ConflictError("This question has already been answered.")
        assessment = await self._assessments.get_by_id(row.assessment_id)
        if assessment is None:
            raise ResourceNotFound("Assessment not found.")
        question = next((q for q in assessment.questions if q.id == data.question_id), None)
        if question is None:
            raise ResourceNotFound("Question not found.")

        given, correct, submission_id = await self._grade(question, data, user_id)
        score = points(question.difficulty) if correct else 0
        answer: dict[str, object] = {
            "question_id": str(question.id),
            **given,
            "time_spent_ms": data.time_spent_ms,
            "correct": correct,
            "score": score,
            "submitted_at": datetime.now(UTC).isoformat(),
        }
        row.question_level_answers = [*row.question_level_answers, answer]
        row.score = float(row.score) + score
        await self._session.commit()
        if submission_id is not None:
            assert self._redis is not None
            await judge.enqueue(self._session, self._redis, submission_id)
        combo_count = self._current_combo(row)
        if correct is None:
            feedback = (
                "Submitted to the judge. The verdict appears on your result."
                if question.type == "code"
                else "Saved. Staff will grade this answer."
            )
        else:
            feedback = (
                "Correct — your answer passed the server check."
                if correct
                else "Incorrect — review the lesson material."
            )
        return GradeResult(
            attempt_id=attempt_id,
            question_id=question.id,
            correct=correct,
            score=score,
            feedback=feedback,
            combo=ComboState(
                count=combo_count,
                multiplier=min(3.0, 1 + combo_count * 0.25),
                best=self._best_combo(row),
            ),
        )

    async def _grade(
        self, question: Question, data: SubmitAnswer, user_id: uuid.UUID
    ) -> tuple[dict[str, object], bool | None, uuid.UUID | None]:
        """(what was answered, verdict or None while pending, judge submission to queue)."""
        if question.type == "mcq" and data.option_index is not None:
            if question.options is None or data.option_index >= len(question.options):
                raise ConflictError("The selected option is invalid.")
            correct = str(data.option_index) in (question.accepted_answers or [])
            return {"option_index": data.option_index}, correct, None
        if question.type == "short_answer" and data.text is not None:
            # A miss is never marked wrong by the machine: staff decide.
            matched = matches(data.text, question.accepted_answers or [])
            return {"text": data.text}, True if matched else None, None
        if question.type == "code" and data.source_code is not None:
            if question.problem_id is None or not await judge.has_hidden_cases(
                self._session, question.problem_id
            ):
                raise ConflictError("This coding question cannot be graded yet.")
            submission = await judge.create_submission(
                self._session,
                problem_id=question.problem_id,
                user_id=user_id,
                source_code=data.source_code,
            )
            given: dict[str, object] = {
                "source_code": data.source_code,
                "judge_submission_id": str(submission.id),
            }
            return given, None, submission.id
        raise ConflictError("That answer does not fit this question type.")

    async def submit(
        self, attempt_id: uuid.UUID, user_id: uuid.UUID
    ) -> AssessmentResult:
        row = await self._attempts.get(attempt_id, for_update=True)
        if row is None or row.user_id != user_id:
            raise ResourceNotFound("Assessment attempt not found.")
        await self._ensure_open(row)
        await get_accessible_assessment(self._session, row.assessment_id, user_id)
        assessment = await self._assessments.get_by_id(row.assessment_id)
        if assessment is None:
            raise ResourceNotFound("Assessment not found.")
        if len(row.question_level_answers) < len(assessment.questions):
            raise ConflictError("Answer every question before submitting.")
        now = datetime.now(UTC)
        row.status = "pending"
        row.submitted_at = now
        finalize_if_graded(self._session, row, assessment)
        attempt = _attempt_contract(row, assessment)
        result = AssessmentResult(
            attempt_id=row.attempt_id,
            assessment_id=row.assessment_id,
            score=float(row.score),
            total_score=attempt.total_score,
            correct_count=sum(1 for a in row.question_level_answers if a["correct"]),
            question_count=len(assessment.questions),
            time_taken_seconds=max(0, round((now - row.started_at).total_seconds())),
            max_combo=self._best_combo(row),
            integrity_flags=row.integrity_flags,
            passed=attempt.passed,
            status=row.status,
        )
        await self._session.commit()
        return result

    async def result(self, attempt_id: uuid.UUID, user_id: uuid.UUID) -> AttemptResult:
        row = await self._attempts.get(attempt_id)
        if row is None or row.user_id != user_id:
            raise ResourceNotFound("Assessment attempt not found.")
        assessment = await get_accessible_assessment(self._session, row.assessment_id, user_id)
        expired = row.status == "expired" or (
            row.status == "in_progress" and datetime.now(UTC) >= row.expires_at
        )
        if row.status == "in_progress" and not expired:
            raise ConflictError("Submit the attempt to see its result.")
        answers = {str(a["question_id"]): a for a in row.question_level_answers}
        questions: list[ResultQuestion] = []
        domains: dict[str, DomainScore] = {}
        for q in assessment.questions:
            answer = answers.get(str(q.id), {})
            correct = answer.get("correct", False)
            option = answer.get("option_index")
            if isinstance(option, int) and q.options and option < len(q.options):
                given = q.options[option]
            else:
                given = str(answer.get("text") or answer.get("source_code") or "")
            score = float(str(answer.get("score", 0)))
            worth = points(q.difficulty)
            questions.append(
                ResultQuestion(
                    question_id=q.id,
                    type=q.type,
                    prompt=q.prompt,
                    domain=q.domain,
                    your_answer=given,
                    correct=None if correct is None else bool(correct),
                    score=score,
                    points=worth,
                    # An attempt that ran out of time was never submitted.
                    explanation="" if expired or correct is None else q.explanation,
                    verdict=answer.get("verdict"),
                    tests_passed=answer.get("tests_passed"),
                    tests_total=answer.get("tests_total"),
                )
            )
            entry = domains.setdefault(
                q.domain or "General",
                DomainScore(domain=q.domain or "General", score=0, total=0, pending=0),
            )
            entry.score += score
            entry.total += worth
            entry.pending += correct is None
        attempt = _attempt_contract(row, assessment)
        return AttemptResult(
            attempt_id=row.attempt_id,
            assessment_id=assessment.id,
            title=assessment.title,
            status="expired" if expired else row.status,
            attempt_number=row.attempt_number,
            attempts_used=await self._attempts.count_for_user(assessment.id, user_id),
            attempts_allowed=assessment.attempts_allowed,
            passing_percent=float(assessment.passing_percent),
            score=attempt.score,
            total_score=attempt.total_score,
            passed=attempt.passed,
            # A single unnamed group says nothing a total does not.
            domains=list(domains.values()) if any(q.domain for q in assessment.questions) else [],
            questions=questions,
        )

    async def record_telemetry(
        self, attempt_id: uuid.UUID, user_id: uuid.UUID, data: TelemetryInput
    ) -> None:
        row = await self._attempts.get(attempt_id, for_update=True)
        if row is None or row.user_id != user_id:
            raise ResourceNotFound("Assessment attempt not found.")
        flag = f"{data.type}@{data.occurred_at.isoformat()}"
        if flag not in row.integrity_flags:
            row.integrity_flags = [*row.integrity_flags, flag]
        await self._session.commit()

    async def _ensure_open(self, row: AssessmentSubmission) -> None:
        if row.status != "in_progress":
            raise ConflictError("This assessment attempt is no longer in progress.")
        if datetime.now(UTC) >= row.expires_at:
            row.status = "expired"
            row.submitted_at = datetime.now(UTC)
            await self._session.commit()
            raise ConflictError("This assessment attempt has expired.")

    @staticmethod
    def _current_combo(row: AssessmentSubmission) -> int:
        count = 0
        for answer in reversed(row.question_level_answers):
            if not answer["correct"]:
                break
            count += 1
        return count

    @classmethod
    def _best_combo(cls, row: AssessmentSubmission) -> int:
        best = current = 0
        for answer in row.question_level_answers:
            current = current + 1 if answer["correct"] else 0
            best = max(best, current)
        return best
