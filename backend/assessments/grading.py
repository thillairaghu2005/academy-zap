"""Deterministic grading (never AI), and the one place an attempt becomes `submitted`."""

import unicodedata
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from assessments.models import Assessment, AssessmentSubmission
from assessments.repositories.assessment import AssessmentRepository
from assessments.repositories.attempt import AttemptRepository
from assessments.rules import QUESTION_POINTS
from judge.hooks import graded_hooks
from judge.models import Submission
from platform_core.events.models import OutboxEvent
from platform_core.events.schema import AssessmentSubmittedEvent

# What an event may carry about an answer: never the learner's free text or code.
_EVENT_KEYS = ("question_id", "option_index", "time_spent_ms", "correct", "score", "submitted_at")


def points(difficulty: str) -> int:
    return QUESTION_POINTS.get(difficulty, 0)


def normalise(text: str) -> str:
    """Case, width, spacing and a final full stop do not matter. Other punctuation does
    ("C++" is not "C", "-1" is not "1")."""
    folded = " ".join(unicodedata.normalize("NFKC", text).casefold().split())
    return folded.rstrip(".").rstrip()


def matches(text: str, accepted: list[str]) -> bool:
    given = normalise(text)
    return bool(given) and any(normalise(a) == given for a in accepted)


def record_grade(
    row: AssessmentSubmission,
    assessment: Assessment,
    question_id: uuid.UUID,
    correct: bool,
    extra: dict[str, object] | None = None,
) -> bool:
    """Grade one pending answer. False when there is nothing pending (already graded)."""
    question = next((q for q in assessment.questions if q.id == question_id), None)
    answers = [dict(a) for a in row.question_level_answers]
    answer = next(
        (a for a in answers if a["question_id"] == str(question_id) and a["correct"] is None), None
    )
    if question is None or answer is None:
        return False
    score = points(question.difficulty) if correct else 0
    answer.update(extra or {}, correct=correct, score=score)
    row.question_level_answers = answers
    row.score = float(row.score) + score
    return True


def finalize_if_graded(
    session: AsyncSession, row: AssessmentSubmission, assessment: Assessment
) -> None:
    """pending -> submitted once nothing is left to grade, emitting the event. The caller holds
    the row lock (so this happens once) and commits."""
    if row.status != "pending" or row.submitted_at is None:
        return
    if any(a["correct"] is None for a in row.question_level_answers):
        return
    row.status = "submitted"
    total = sum(points(q.difficulty) for q in assessment.questions)
    event = AssessmentSubmittedEvent(
        user_id=row.user_id,
        idempotency_key=f"assessment.submitted:{row.attempt_id}",
        session_fingerprint=f"auth:{row.user_id}",
        assessment_id=assessment.id,
        assessment_kind="main",
        score_pct=float(row.score) / total * 100 if total else 0,
        max_score=float(total),
        time_taken_seconds=max(0, round((row.submitted_at - row.started_at).total_seconds())),
        attempt_number=row.attempt_number,
        question_level_answers=[
            {k: a[k] for k in _EVENT_KEYS if k in a} for a in row.question_level_answers
        ],
    )
    session.add(
        OutboxEvent(
            event_type=event.event_type,
            payload=event.model_dump(mode="json"),
            idempotency_key=event.idempotency_key,
        )
    )


async def apply_judge_verdict(session: AsyncSession, submission: Submission) -> None:
    """Judge hook: runs in the grading transaction for every graded submission."""
    found = await AttemptRepository(session).find_by_judge_submission(submission.id)
    if found is None:
        return
    assessment = await AssessmentRepository(session).get_by_id(found.assessment_id)
    if assessment is None:
        return
    answer = next(
        a
        for a in found.question_level_answers
        if a.get("judge_submission_id") == str(submission.id)
    )
    graded = record_grade(
        found,
        assessment,
        uuid.UUID(str(answer["question_id"])),
        submission.verdict == "accepted",
        {
            "verdict": submission.verdict,
            "tests_passed": submission.test_cases_passed,
            "tests_total": submission.test_cases_total,
        },
    )
    if graded:
        finalize_if_graded(session, found, assessment)


graded_hooks.append(apply_judge_verdict)
