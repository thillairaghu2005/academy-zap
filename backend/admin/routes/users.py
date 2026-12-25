"""Admin user management: entitlements."""

import uuid
from datetime import datetime
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel

from commerce import access
from platform_core.core.deps import AdminUser, DbSession
from platform_core.core.exceptions import ResourceNotFound
from platform_core.core.repositories.user import UserRepository
from platform_core.core.services.audit_log import AuditLogService

router = APIRouter(prefix="/admin/users", tags=["admin"])


class EntitlementGrant(BaseModel):
    product_id: uuid.UUID
    kind: Literal["course", "plan"]
    expires_at: datetime | None = None


@router.post("/{user_id}/entitlements", status_code=204)
async def grant_entitlement(
    user_id: uuid.UUID, body: EntitlementGrant, session: DbSession, admin: AdminUser
) -> None:
    if await UserRepository(session).get_by_id(user_id) is None:
        raise ResourceNotFound("User not found.")
    await access.grant(
        session, user_id, body.product_id, kind=body.kind, expires_at=body.expires_at
    )
    await AuditLogService(session).record(
        actor_user_id=admin.id,
        action="entitlement.grant",
        resource_type="user",
        resource_id=str(user_id),
        context=body.model_dump(mode="json"),
    )


@router.delete("/{user_id}/entitlements", status_code=204)
async def revoke_entitlement(
    user_id: uuid.UUID, product_id: uuid.UUID, session: DbSession, admin: AdminUser
) -> None:
    if not await access.revoke(session, user_id, product_id):
        raise ResourceNotFound("Entitlement not found.")
    await AuditLogService(session).record(
        actor_user_id=admin.id,
        action="entitlement.revoke",
        resource_type="user",
        resource_id=str(user_id),
        context={"product_id": str(product_id)},
    )
