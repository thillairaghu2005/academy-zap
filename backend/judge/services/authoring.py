"""Staff problem authoring. Editing replaces the cases; submissions are left alone."""

import re
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from judge.models import Problem, SampleCase, TestCase
from platform_core.contracts import judge as contracts
from platform_core.core.exceptions import ResourceNotFound, UnprocessableEntity
from platform_core.core.services.audit_log import AuditLogService

_WITH_CASES = (selectinload(Problem.sample_cases), selectinload(Problem.test_cases))


class ProblemAuthoringService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def list_problems(self) -> list[contracts.AdminProblem]:
        rows = await self._session.scalars(
            select(Problem).options(*_WITH_CASES).order_by(Problem.title)
        )
        return [_contract(row) for row in rows]

    async def get(self, problem_id: uuid.UUID) -> contracts.AdminProblem:
        return _contract(await self._load(problem_id))

    async def create(
        self, data: contracts.ProblemInput, actor_id: uuid.UUID
    ) -> contracts.AdminProblem:
        base = re.sub(r"[^a-z0-9]+", "-", data.title.lower()).strip("-")[:100] or "problem"
        row = Problem(
            id=uuid.uuid4(),
            slug=f"{base}-{uuid.uuid4().hex[:6]}",
            published=False,
            sample_cases=[],
            test_cases=[],
        )
        _apply(row, data)
        self._session.add(row)
        return await self._save(row, actor_id, "problem.create")

    async def update(
        self, problem_id: uuid.UUID, data: contracts.ProblemInput, actor_id: uuid.UUID
    ) -> contracts.AdminProblem:
        row = await self._load(problem_id)
        _apply(row, data)
        if row.published:
            _check_publishable(row)
        return await self._save(row, actor_id, "problem.update")

    async def set_published(
        self, problem_id: uuid.UUID, published: bool, actor_id: uuid.UUID
    ) -> contracts.AdminProblem:
        row = await self._load(problem_id)
        if published:
            _check_publishable(row)
        row.published = published
        action = "problem.publish" if published else "problem.unpublish"
        return await self._save(row, actor_id, action)

    async def _load(self, problem_id: uuid.UUID) -> Problem:
        row = await self._session.scalar(
            select(Problem).where(Problem.id == problem_id).options(*_WITH_CASES).with_for_update()
        )
        if row is None:
            raise ResourceNotFound("Problem not found.")
        return row

    async def _save(
        self, row: Problem, actor_id: uuid.UUID, action: str
    ) -> contracts.AdminProblem:
        await self._session.flush()
        # `record` commits, so the change and its audit row land together.
        await AuditLogService(self._session).record(
            actor_user_id=actor_id,
            action=action,
            resource_type="problem",
            resource_id=str(row.id),
        )
        return _contract(row)


def _check_publishable(row: Problem) -> None:
    # With no hidden case the grader would accept any program.
    if not row.test_cases:
        raise UnprocessableEntity("Add at least one hidden test case before publishing.")


def _apply(row: Problem, data: contracts.ProblemInput) -> None:
    for field, value in data.model_dump(exclude={"sample_cases", "hidden_cases"}).items():
        setattr(row, field, value)
    row.sample_cases = [
        SampleCase(**case.model_dump(), position=i) for i, case in enumerate(data.sample_cases)
    ]
    row.test_cases = [
        TestCase(**case.model_dump(), position=i)
        for i, case in enumerate(data.hidden_cases, start=1)
    ]


def _contract(row: Problem) -> contracts.AdminProblem:
    return contracts.AdminProblem(
        id=row.id,
        slug=row.slug,
        published=row.published,
        title=row.title,
        difficulty=row.difficulty,
        estimated_minutes=row.estimated_minutes,
        topics=row.topics,
        is_free=row.is_free,
        statement=row.statement,
        constraints=row.constraints,
        starter_code=row.starter_code,
        time_limit_ms=row.time_limit_ms,
        memory_limit_kb=row.memory_limit_kb,
        sample_cases=[
            contracts.SampleCase(input=c.input, output=c.output, explanation=c.explanation)
            for c in row.sample_cases
        ],
        hidden_cases=[
            contracts.HiddenCase(input=c.input, expected_output=c.expected_output)
            for c in row.test_cases
        ],
    )
