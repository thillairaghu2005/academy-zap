import uuid
from typing import Annotated

from fastapi import APIRouter

from content.services.media import MediaService
from platform_core.contracts.content import (
    LessonMedia,
    SignedManifest,
    UploadConfirm,
    UploadRequest,
    UploadTicket,
)
from platform_core.core.deps import CurrentUser, DbSession, require_role
from platform_core.core.models.user import User
from platform_core.core.rbac import STAFF_ROLES

router = APIRouter(tags=["content"])

StaffUser = Annotated[User, require_role(*STAFF_ROLES)]


@router.post("/studio/lessons/{lesson_id}/upload", response_model=UploadTicket)
async def create_upload(
    lesson_id: uuid.UUID, data: UploadRequest, session: DbSession, _staff: StaffUser
) -> UploadTicket:
    return await MediaService(session).create_upload(lesson_id, data)


@router.post("/studio/lessons/{lesson_id}/upload/confirm", response_model=LessonMedia)
async def confirm_upload(
    lesson_id: uuid.UUID, data: UploadConfirm, session: DbSession, _staff: StaffUser
) -> LessonMedia:
    return await MediaService(session).confirm_upload(lesson_id, data)


@router.get("/lessons/{lesson_id}/manifest", response_model=SignedManifest)
async def get_manifest(
    lesson_id: uuid.UUID, session: DbSession, current_user: CurrentUser
) -> SignedManifest:
    return await MediaService(session).get_manifest(lesson_id, current_user.id)
