"""Account: onboarding, preferences, data export and deletion (`/me/account`). Password reset,
email verification and sessions are in `platform_core.core.routes.auth`."""

from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from account import service
from account.models import AccountProfile
from platform_core.contracts.account import (
    Account,
    DeleteAccountInput,
    Onboarding,
    Preferences,
)
from platform_core.core.deps import CurrentUser, DbSession, RedisClient
from platform_core.core.exceptions import ConflictError
from platform_core.core.models.user import User
from platform_core.core.rate_limiting import CompatibleRateLimiter
from platform_core.core.rbac import ADMIN_ROLES
from platform_core.core.registry import register_subsystem
from platform_core.core.services import sessions

router = APIRouter(prefix="/me/account", tags=["account"])
_write_limit = Depends(CompatibleRateLimiter(times=10, seconds=60))


async def _view(session: AsyncSession, user: User) -> Account:
    profile = await session.get(AccountProfile, user.id)
    return Account(
        email=user.email,
        email_verified=user.email_verified,
        has_password=user.hashed_password is not None,
        onboarding=Onboarding(**profile.onboarding) if profile and profile.onboarding else None,
        preferences=Preferences(**(profile.preferences or {}) if profile else {}),
    )


async def _profile(session: AsyncSession, user: User) -> AccountProfile:
    profile = await session.get(AccountProfile, user.id)
    if profile is None:
        profile = AccountProfile(user_id=user.id)
        session.add(profile)
    return profile


@router.get("", response_model=Account)
async def get_account(session: DbSession, user: CurrentUser) -> Account:
    return await _view(session, user)


@router.put("/onboarding", response_model=Account)
async def save_onboarding(body: Onboarding, session: DbSession, user: CurrentUser) -> Account:
    profile = await _profile(session, user)
    profile.onboarding = body.model_dump()
    # The quiz answer is the starting default; preferences saved later win.
    profile.preferences = {"default_format": body.format, **(profile.preferences or {})}
    await session.commit()
    return await _view(session, user)


@router.put("/preferences", response_model=Account)
async def save_preferences(body: Preferences, session: DbSession, user: CurrentUser) -> Account:
    (await _profile(session, user)).preferences = body.model_dump()
    await session.commit()
    return await _view(session, user)


@router.get("/export", dependencies=[_write_limit])
async def export_data(session: DbSession, user: CurrentUser) -> dict[str, Any]:
    return await service.export(session, user)


@router.post("/delete", status_code=204, dependencies=[_write_limit])
async def delete_account(
    body: DeleteAccountInput, session: DbSession, redis: RedisClient, user: CurrentUser
) -> None:
    if user.role in ADMIN_ROLES:
        raise ConflictError("Administrator accounts are removed by another administrator.")
    if user.hashed_password is not None:
        await sessions.check_password(redis, user, body.password or "")
    await service.anonymise(session, redis, user)
    await sessions.forget_all(redis, user.id)


register_subsystem("account", router)
