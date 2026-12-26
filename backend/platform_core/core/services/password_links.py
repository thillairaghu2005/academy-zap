"""Issue and consume the one-time set-password link of an account that has never had a way in.

Refusing accounts with a password or a linked OAuth identity is what stops an admin-held link
from taking over an account somebody already uses.
"""

import asyncio
import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from platform_core.core.config import settings
from platform_core.core.exceptions import AppError, ConflictError
from platform_core.core.models.oauth_account import OAuthAccount
from platform_core.core.models.password_token import PasswordSetToken
from platform_core.core.models.user import User
from platform_core.core.security import hash_password

LINK_LIFETIME = timedelta(days=3)


class InvalidPasswordLink(AppError):
    detail = "This link is invalid or has expired."


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


async def _can_receive_link(session: AsyncSession, user: User) -> bool:
    if not user.is_active or user.hashed_password is not None:
        return False
    linked = select(OAuthAccount.user_id).where(OAuthAccount.user_id == user.id).limit(1)
    return await session.scalar(linked) is None


async def issue(session: AsyncSession, user: User) -> tuple[str, datetime]:
    """(url, expires_at). Replaces any earlier link. The caller commits."""
    if not await _can_receive_link(session, user):
        raise ConflictError("This account already has a way to sign in, or is deactivated.")
    await session.execute(delete(PasswordSetToken).where(PasswordSetToken.user_id == user.id))
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(UTC) + LINK_LIFETIME
    session.add(PasswordSetToken(token_hash=_digest(token), user_id=user.id, expires_at=expires_at))
    # In the fragment, so the token never reaches server or proxy logs.
    return f"{settings.FRONTEND_URL}/set-password#token={token}", expires_at


async def consume(session: AsyncSession, token: str, password: str) -> None:
    now = datetime.now(UTC)
    # One UPDATE, so two concurrent requests cannot both spend the token.
    user_id: uuid.UUID | None = await session.scalar(
        update(PasswordSetToken)
        .where(
            PasswordSetToken.token_hash == _digest(token),
            PasswordSetToken.used_at.is_(None),
            PasswordSetToken.expires_at > now,
        )
        .values(used_at=now)
        .returning(PasswordSetToken.user_id)
    )
    user = await session.get(User, user_id, with_for_update=True) if user_id else None
    if user is None or not await _can_receive_link(session, user):
        raise InvalidPasswordLink()
    user.hashed_password = await asyncio.to_thread(hash_password, password)
    user.token_version += 1
    await session.commit()
