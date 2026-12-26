"""Admin user management: accounts, roles and entitlements.

An admin manages learner and author accounts only; admins and super admins are managed by a
super admin. Nobody changes their own role or status.
"""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Query
from pydantic import BaseModel
from sqlalchemy import Select, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from admin.models import UserTag
from commerce import access
from platform_core.contracts.customers import AdminUserRow, UserFilters, UserListQuery, UserPage
from platform_core.core.deps import AdminUser, DbSession
from platform_core.core.exceptions import PermissionDenied, ResourceNotFound
from platform_core.core.models.user import User
from platform_core.core.rbac import Role
from platform_core.core.repositories.user import UserRepository
from platform_core.core.schemas.user import UserRead
from platform_core.core.services.audit_log import AuditLogService

router = APIRouter(prefix="/admin/users", tags=["admin"])


_ADMIN_MANAGED = frozenset({Role.STUDENT, Role.INTERN, Role.AUTHOR})


class UserPatch(BaseModel):
    role: Role | None = None
    is_active: bool | None = None


def require_manageable(actor: User, *roles: Role) -> None:
    """An admin acts on learner and author accounts only."""
    if Role(actor.role) != Role.SUPER_ADMIN and not _ADMIN_MANAGED.issuperset(roles):
        raise PermissionDenied("Only a super admin can manage admin accounts.")


def filtered_users(filters: UserFilters) -> Select[tuple[User]]:
    query = select(User)
    if filters.search:
        query = query.where(
            or_(
                User.email.icontains(filters.search, autoescape=True),
                User.display_name.icontains(filters.search, autoescape=True),
            )
        )
    if filters.role:
        query = query.where(User.role == filters.role)
    if filters.status:
        query = query.where(User.is_active.is_(filters.status == "active"))
    if filters.tag:
        query = query.where(User.id.in_(select(UserTag.user_id).where(UserTag.tag == filters.tag)))
    now = datetime.now(UTC)
    if filters.active_within_days:
        query = query.where(
            User.last_active_at >= now - timedelta(days=filters.active_within_days)
        )
    if filters.inactive_for_days:
        cutoff = now - timedelta(days=filters.inactive_for_days)
        query = query.where(or_(User.last_active_at.is_(None), User.last_active_at < cutoff))
    return query.order_by(User.created_at.desc(), User.id)


async def count_users(session: AsyncSession, filters: UserFilters) -> int:
    query = filtered_users(filters).order_by(None).subquery()
    return await session.scalar(select(func.count()).select_from(query)) or 0


async def user_rows(session: AsyncSession, users: list[User]) -> list[AdminUserRow]:
    tags: dict[uuid.UUID, list[str]] = {}
    for row in await session.scalars(
        select(UserTag).where(UserTag.user_id.in_([u.id for u in users])).order_by(UserTag.tag)
    ):
        tags.setdefault(row.user_id, []).append(row.tag)
    return [
        AdminUserRow(
            **UserRead.model_validate(u).model_dump(),
            last_active_at=u.last_active_at,
            tags=tags.get(u.id, []),
        )
        for u in users
    ]


@router.get("", response_model=UserPage)
async def list_users(
    session: DbSession, _admin: AdminUser, query: Annotated[UserListQuery, Query()]
) -> UserPage:
    rows = await session.scalars(
        filtered_users(query).limit(query.limit).offset(query.offset)
    )
    return UserPage(
        items=await user_rows(session, list(rows)), total=await count_users(session, query)
    )


@router.patch("/{user_id}", response_model=UserRead)
async def update_user(
    user_id: uuid.UUID, body: UserPatch, session: DbSession, admin: AdminUser
) -> UserRead:
    if user_id == admin.id:
        raise PermissionDenied("You cannot change your own role or status.")
    user = await session.get(User, user_id, with_for_update=True)
    if user is None:
        raise ResourceNotFound("User not found.")
    require_manageable(admin, Role(user.role), body.role or Role(user.role))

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
