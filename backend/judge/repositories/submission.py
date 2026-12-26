"""Judge submission repository — the persistence boundary for submissions.

Ownership scoping (slice 10 remediation F-5) is enforced HERE, in the query, not in
the service layer: every API-facing read carries the caller's `user_id`, so a
submission is only reachable by its owner. The worker path (system process,
no caller context) uses the unscoped `get_by_id` / `claim_processing`.

`claim_processing` is the ATOMIC claim (F-10): a single `UPDATE ... WHERE status='queued'
RETURNING` — two concurrent workers cannot both claim the same submission.
"""

import uuid
from collections.abc import Sequence

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from judge.models import Submission, TestCase


class SubmissionRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(self, **kwargs: object) -> Submission:
        submission = Submission(**kwargs)
        self._session.add(submission)
        await self._session.flush()
        return submission

    async def get_by_id(self, submission_id: uuid.UUID) -> Submission | None:
        """Unscoped read — worker/system path only."""
        result = await self._session.execute(
            select(Submission).where(Submission.id == submission_id)
        )
        return result.scalars().first()

    async def get_owned(
        self,
        submission_id: uuid.UUID,
        *,
        user_id: uuid.UUID,
    ) -> Submission | None:
        """API-facing read: id + owner must both match, or the row does not exist."""
        result = await self._session.execute(
            select(Submission).where(
                Submission.id == submission_id,
                Submission.user_id == user_id,
            )
        )
        return result.scalars().first()

    async def list_graded(
        self, problem_id: uuid.UUID, *, user_id: uuid.UUID
    ) -> Sequence[Submission]:
        result = await self._session.execute(
            select(Submission)
            .where(
                Submission.problem_id == problem_id,
                Submission.user_id == user_id,
                Submission.status == "graded",
            )
            .order_by(Submission.created_at.desc())
            .limit(50)
        )
        return result.scalars().all()

    async def solved_problem_ids(self, *, user_id: uuid.UUID) -> list[uuid.UUID]:
        result = await self._session.execute(
            select(Submission.problem_id)
            .where(Submission.user_id == user_id, Submission.verdict == "accepted")
            .distinct()
        )
        return list(result.scalars().all())

    async def claim_processing(self, submission_id: uuid.UUID) -> bool:
        """Atomically claim a queued submission. True only for the worker that won."""
        result = await self._session.execute(
            update(Submission)
            .where(Submission.id == submission_id, Submission.status == "queued")
            .values(status="processing", updated_at=func.now())
            .returning(Submission.id)
        )
        return result.scalar_one_or_none() is not None

    async def mark_error(self, submission_id: uuid.UUID | None, message: str) -> None:
        if submission_id is None:
            return
        await self._session.execute(
            update(Submission)
            .where(Submission.id == submission_id)
            .values(status="error", error=message[:500], updated_at=func.now())
        )

    async def get_test_cases(self, problem_id: uuid.UUID) -> Sequence[TestCase]:
        result = await self._session.execute(
            select(TestCase).where(TestCase.problem_id == problem_id).order_by(TestCase.position)
        )
        return result.scalars().all()
