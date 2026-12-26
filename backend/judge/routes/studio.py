"""Problem authoring. Staff only; this is the one place hidden cases are served."""

import uuid

from fastapi import APIRouter

from judge.services.authoring import ProblemAuthoringService
from platform_core.contracts.judge import AdminProblem, ProblemInput
from platform_core.core.deps import CurrentUser, DbSession, require_role
from platform_core.core.rbac import STAFF_ROLES

router = APIRouter(
    prefix="/studio/problems", tags=["studio"], dependencies=[require_role(*STAFF_ROLES)]
)


@router.get("", response_model=list[AdminProblem])
async def list_problems(session: DbSession) -> list[AdminProblem]:
    return await ProblemAuthoringService(session).list_problems()


@router.post("", response_model=AdminProblem, status_code=201)
async def create_problem(
    data: ProblemInput, session: DbSession, current_user: CurrentUser
) -> AdminProblem:
    return await ProblemAuthoringService(session).create(data, current_user.id)


@router.get("/{problem_id}", response_model=AdminProblem)
async def get_problem(problem_id: uuid.UUID, session: DbSession) -> AdminProblem:
    return await ProblemAuthoringService(session).get(problem_id)


@router.put("/{problem_id}", response_model=AdminProblem)
async def update_problem(
    problem_id: uuid.UUID, data: ProblemInput, session: DbSession, current_user: CurrentUser
) -> AdminProblem:
    return await ProblemAuthoringService(session).update(problem_id, data, current_user.id)


@router.post("/{problem_id}/publish", response_model=AdminProblem)
async def publish(
    problem_id: uuid.UUID, session: DbSession, current_user: CurrentUser
) -> AdminProblem:
    return await ProblemAuthoringService(session).set_published(problem_id, True, current_user.id)


@router.post("/{problem_id}/unpublish", response_model=AdminProblem)
async def unpublish(
    problem_id: uuid.UUID, session: DbSession, current_user: CurrentUser
) -> AdminProblem:
    return await ProblemAuthoringService(session).set_published(problem_id, False, current_user.id)
