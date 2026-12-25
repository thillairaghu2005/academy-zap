"""Admin user management: accounts, roles and entitlements.

An admin manages learner and author accounts only; admins and super admins are managed by a
super admin. Nobody changes their own role or status.
"""

import uuid
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Query
from pydantic import BaseModel
from sqlalchemy import func, or_, select

from commerce import access
from platform_core.core.deps import AdminUser, DbSession
from platform_core.core.exceptions import PermissionDenied, ResourceNotFound
from platform_core.core.models.user import User
from platform_core.core.rbac import Role
from platform_core.core.repositories.user import UserRepository
from platform_core.core.schemas.user import UserRead
from platform_core.core.services.audit_log import AuditLogService

router = APIRouter(prefix="/admin/users", tags=["admin"])


_ADMIN_MANAGED = frozenset({Role.STUDENT, Role.INTERN, Role.AUTHOR})


class UserPage(BaseModel):
    items: list[UserRead]
    total: int


class UserPatch(BaseModel):
    role: Role | None = None
    is_active: bool | None = None


@router.get("", response_model=UserPage)
async def list_users(
    session: DbSession,
    _admin: AdminUser,
    search: str = Query("", max_length=120),
    role: Role | None = None,
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
) -> UserPage:
    query = select(User)
    if search:
        query = query.where(
            or_(
                User.email.icontains(search, autoescape=True),
                User.display_name.icontains(search, autoescape=True),
            )
        )
    if role:
        query = query.where(User.role == role)
    total = await session.scalar(select(func.count()).select_from(query.subquery()))
    rows = await session.scalars(
        query.order_by(User.created_at.desc(), User.id).limit(limit).offset(offset)
    )
    return UserPage(items=[UserRead.model_validate(row) for row in rows], total=total or 0)


@router.patch("/{user_id}", response_model=UserRead)
async def update_user(
    user_id: uuid.UUID, body: UserPatch, session: DbSession, admin: AdminUser
) -> UserRead:
    if user_id == admin.id:
        raise PermissionDenied("You cannot change your own role or status.")
    user = await session.get(User, user_id, with_for_update=True)
    if user is None:
        raise ResourceNotFound("User not found.")
    if Role(admin.role) != Role.SUPER_ADMIN and not (
        Role(user.role) in _ADMIN_MANAGED and (body.role or Role(user.role)) in _ADMIN_MANAGED
    ):
        raise PermissionDenied("Only a super admin can manage admin accounts.")

    before = {"role": str(user.role), "is_active": user.is_active}
    if body.role is not None:
        user.role = body.role
    if body.is_active is not None:
        if not body.is_active:
            user.token_version += 1  # reactivating must not revive old sessions
        user.is_active = body.is_active
    await AuditLogService(session).record(
        actor_user_id=admin.id,
        action="user.update",
        resource_type="user",
        resource_id=str(user_id),
        context={"before": before, "after": body.model_dump(mode="json", exclude_none=True)},
    )
    await session.refresh(user)
    return UserRead.model_validate(user)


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
