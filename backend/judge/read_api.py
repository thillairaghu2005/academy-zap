"""Judge published read-API: what other subsystems may ask about problems and attempts."""

import uuid
from collections.abc import Iterable

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from judge.models import Problem, Submission
from judge.repositories.problem import ProblemRepository


async def get_published_problem(session: AsyncSession, problem_id: uuid.UUID) -> Problem | None:
    return await ProblemRepository(session).get_published(problem_id)


async def attempts(
    session: AsyncSession, problem_ids: Iterable[uuid.UUID], user_ids: Iterable[uuid.UUID]
) -> dict[tuple[uuid.UUID, uuid.UUID], tuple[float, bool]]:
    """(problem, user) -> (best % of hidden tests passed, ever accepted), graded runs only."""
    rows = await session.execute(
        select(
            Submission.problem_id,
            Submission.user_id,
            func.max(
                Submission.test_cases_passed
                * 100.0
                / func.nullif(Submission.test_cases_total, 0)
            ),
            func.bool_or(Submission.verdict == "accepted"),
        )
        .where(
            Submission.problem_id.in_(list(problem_ids)),
            Submission.user_id.in_(list(user_ids)),
            Submission.status == "graded",
        )
        .group_by(Submission.problem_id, Submission.user_id)
    )
    return {(p, u): (round(float(best or 0), 1), bool(ok)) for p, u, best, ok in rows}


async def solved_problems(session: AsyncSession, user_id: uuid.UUID) -> list[Problem]:
    """Published problems the user has had accepted."""
    accepted = select(Submission.problem_id).where(
        Submission.user_id == user_id, Submission.verdict == "accepted"
    )
    rows = await session.scalars(
        select(Problem).where(Problem.published, Problem.id.in_(accepted)).order_by(Problem.title)
    )
    return list(rows)
