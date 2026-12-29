"""One-time links: set-password, password reset and email verification.

The set-password link is copied by an admin, so it refuses accounts with a password or a linked
OAuth identity: that stops it taking over an account somebody already uses. Reset and verify
links go only to the account's owner. No email is sent yet, so outside production they are
logged; they are never logged in production and never returned by the API.
"""

import asyncio
import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta

import structlog
from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from platform_core.core.config import settings
from platform_core.core.exceptions import AppError, ConflictError
from platform_core.core.models.oauth_account import OAuthAccount
from platform_core.core.models.password_token import PasswordSetToken
from platform_core.core.models.user import User
from platform_core.core.repositories.user import UserRepository
from platform_core.core.security import hash_password

LINK_LIFETIME = timedelta(days=3)
RESET_LIFETIME = timedelta(hours=1)
VERIFY_LIFETIME = timedelta(days=3)


class InvalidPasswordLink(AppError):
    detail = "This link is invalid or has expired."


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


async def _can_receive_link(session: AsyncSession, user: User) -> bool:
    if not user.is_active or user.hashed_password is not None:
        return False
    linked = select(OAuthAccount.user_id).where(OAuthAccount.user_id == user.id).limit(1)
    return await session.scalar(linked) is None


async def _new_token(
    session: AsyncSession, user_id: uuid.UUID, purpose: str, lifetime: timedelta
) -> tuple[str, datetime]:
    """Replaces any earlier token of the same purpose. The caller commits."""
    await session.execute(
        delete(PasswordSetToken).where(
            PasswordSetToken.user_id == user_id, PasswordSetToken.purpose == purpose
        )
    )
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(UTC) + lifetime
    session.add(
        PasswordSetToken(
            token_hash=_digest(token), user_id=user_id, purpose=purpose, expires_at=expires_at
        )
    )
    return token, expires_at


def _url(page: str, token: str) -> str:
    # In the fragment, so the token never reaches server or proxy logs.
    return f"{settings.FRONTEND_URL}/{page}#token={token}"


def _log_link(event: str, url: str) -> None:
    if not settings.is_production:
        structlog.get_logger().info(event, url=url)


async def _spend(
    session: AsyncSession, token: str, purpose: str, user_id: uuid.UUID | None = None
) -> User:
    now = datetime.now(UTC)
    conditions = [
        PasswordSetToken.token_hash == _digest(token),
        PasswordSetToken.purpose == purpose,
        PasswordSetToken.used_at.is_(None),
        PasswordSetToken.expires_at > now,
    ]
    if user_id is not None:
        conditions.append(PasswordSetToken.user_id == user_id)
    # One UPDATE, so two concurrent requests cannot both spend the token.
    owner: uuid.UUID | None = await session.scalar(
        update(PasswordSetToken)
        .where(*conditions)
        .values(used_at=now)
        .returning(PasswordSetToken.user_id)
    )
    user = await session.get(User, owner, with_for_update=True) if owner else None
    if user is None or not user.is_active:
        raise InvalidPasswordLink()
    return user


async def issue(session: AsyncSession, user: User) -> tuple[str, datetime]:
    """(url, expires_at). Replaces any earlier link. The caller commits."""
    if not await _can_receive_link(session, user):
        raise ConflictError("This account already has a way to sign in, or is deactivated.")
    token, expires_at = await _new_token(session, user.id, "set", LINK_LIFETIME)
    return _url("set-password", token), expires_at


async def consume(session: AsyncSession, token: str, password: str) -> None:
    user = await _spend(session, token, "set")
    if not await _can_receive_link(session, user):
        raise InvalidPasswordLink()
    user.hashed_password = await asyncio.to_thread(hash_password, password)
    user.token_version += 1
    await session.commit()


async def send_reset(session: AsyncSession, email: str) -> None:
    """Silent for unknown or deactivated accounts."""
    user = await UserRepository(session).get_by_email(email)
    if user is None or not user.is_active:
        return
    token, _ = await _new_token(session, user.id, "reset", RESET_LIFETIME)
    await session.commit()
    _log_link("password_reset_link", _url("reset", token))


async def reset(session: AsyncSession, token: str, password: str) -> None:
    user = await _spend(session, token, "reset")
    user.hashed_password = await asyncio.to_thread(hash_password, password)
    user.email_verified = True  # the link reached this address
    user.token_version += 1  # ends every session
    await session.execute(
        delete(PasswordSetToken).where(
            PasswordSetToken.user_id == user.id, PasswordSetToken.purpose != "reset"
        )
    )
    await session.commit()


async def send_verification(session: AsyncSession, user: User) -> None:
    if user.email_verified:
        return
    token, _ = await _new_token(session, user.id, "verify", VERIFY_LIFETIME)
    await session.commit()
    _log_link("email_verification_link", _url("verify", token))


async def verify_email(session: AsyncSession, token: str, user_id: uuid.UUID) -> None:
    """Only the signed-in owner can confirm, so a victim's click cannot verify an account that
    somebody else registered with their address."""
    user = await _spend(session, token, "verify", user_id)
    user.email_verified = True
    await session.commit()
