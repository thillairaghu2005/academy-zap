import uuid

from fastapi import APIRouter

from platform_core.contracts.content import SignedManifest
from platform_core.core.deps import CurrentUser
from platform_core.core.exceptions import NotImplementedFoundationError

router = APIRouter(tags=["content"])


@router.get("/lessons/{lesson_id}/manifest", response_model=SignedManifest)
async def get_manifest(lesson_id: uuid.UUID, _current_user: CurrentUser) -> SignedManifest:
    raise NotImplementedFoundationError(
        "content", see="ZAPSTERS_PLATFORM_FULL_ARCHITECTURE.md §2.3"
    )
