"""What other subsystems may ask of the judge queue: grade code for them and hear the outcome."""

import uuid
from collections.abc import Awaitable, Callable

from sqlalchemy.ext.asyncio import AsyncSession

from judge.models import Submission, TestCase
from judge.repositories.submission import SubmissionRepository
from judge.services.submission import JUDGE_QUEUE_STREAM
from platform_core.core.redis import AsyncRedis

GradedHook = Callable[[AsyncSession, Submission], Awaitable[None]]

# Run inside the grading transaction, so a hook's writes land with the verdict or not at all.
graded_hooks: list[GradedHook] = []


async def has_hidden_cases(session: AsyncSession, problem_id: uuid.UUID) -> bool:
    """Without a hidden case the grader accepts any program."""
    cases: list[TestCase] = list(await SubmissionRepository(session).get_test_cases(problem_id))
    return bool(cases)


async def create_submission(
    session: AsyncSession, *, problem_id: uuid.UUID, user_id: uuid.UUID, source_code: str
) -> Submission:
    """Flushes only. Call `enqueue` after committing: the worker reads on its own connection."""
    return await SubmissionRepository(session).create(
        problem_id=problem_id,
        user_id=user_id,
        language="python",
        source_code=source_code,
        status="queued",
        test_cases_passed=0,
        test_cases_total=0,
    )


async def enqueue(session: AsyncSession, redis: AsyncRedis, submission_id: uuid.UUID) -> None:
    try:
        await redis.xadd(JUDGE_QUEUE_STREAM, {"submission_id": str(submission_id)})
    except Exception as exc:  # noqa: BLE001 - left in `error` it is visible for manual grading
        await SubmissionRepository(session).mark_error(submission_id, f"not queued: {exc}")
        await session.commit()


async def submission_status(session: AsyncSession, submission_id: uuid.UUID) -> str | None:
    row = await SubmissionRepository(session).get_by_id(submission_id)
    return row.status if row else None
