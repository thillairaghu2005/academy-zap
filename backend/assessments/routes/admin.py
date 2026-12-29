"""Staff authoring and manual grading."""

import uuid

from fastapi import APIRouter

from assessments.services.authoring import AssessmentAuthoringService
from platform_core.contracts.assessments import (
    AdminAssessment,
    AssessmentInput,
    PendingReview,
    ReviewDecision,
)
from platform_core.core.deps import CurrentUser, DbSession, require_role
from platform_core.core.rbac import STAFF_ROLES

router = APIRouter(
    prefix="/admin/assessments", tags=["admin"], dependencies=[require_role(*STAFF_ROLES)]
)


@router.get("", response_model=list[AdminAssessment])
async def list_all(session: DbSession) -> list[AdminAssessment]:
    return await AssessmentAuthoringService(session).list_all()


@router.post("", response_model=AdminAssessment, status_code=201)
async def create(
    data: AssessmentInput, session: DbSession, current_user: CurrentUser
) -> AdminAssessment:
    return await AssessmentAuthoringService(session).create(data, current_user.id)


@router.get("/reviews", response_model=list[PendingReview])
async def pending_reviews(session: DbSession) -> list[PendingReview]:
    return await AssessmentAuthoringService(session).pending_reviews()


@router.post("/reviews/{attempt_id}/{question_id}", status_code=204)
async def grade(
    attempt_id: uuid.UUID,
    question_id: uuid.UUID,
    decision: ReviewDecision,
    session: DbSession,
    current_user: CurrentUser,
) -> None:
    await AssessmentAuthoringService(session).grade(
        attempt_id, question_id, decision.correct, current_user.id
    )


@router.put("/{assessment_id}", response_model=AdminAssessment)
async def update(
    assessment_id: uuid.UUID,
    data: AssessmentInput,
    session: DbSession,
    current_user: CurrentUser,
) -> AdminAssessment:
    return await AssessmentAuthoringService(session).update(assessment_id, data, current_user.id)


@router.post("/{assessment_id}/publish", response_model=AdminAssessment)
async def publish(
    assessment_id: uuid.UUID, session: DbSession, current_user: CurrentUser
) -> AdminAssessment:
    return await AssessmentAuthoringService(session).set_published(
        assessment_id, True, current_user.id
    )


@router.post("/{assessment_id}/unpublish", response_model=AdminAssessment)
async def unpublish(
    assessment_id: uuid.UUID, session: DbSession, current_user: CurrentUser
) -> AdminAssessment:
    return await AssessmentAuthoringService(session).set_published(
        assessment_id, False, current_user.id
    )
