"""The list of a user's signed-in sessions, and the password re-check for sensitive actions.

Revocation itself is the Redis denylist in `security`; this hash only names the sessions.
"""

import asyncio
import json
import uuid
from datetime import UTC, datetime

from platform_core.core.config import settings
from platform_core.core.constants import DENYLIST_KEY_PREFIX, TOKEN_TYPE_REFRESH
from platform_core.core.exceptions import PermissionDenied, TooManyAttempts
from platform_core.core.models.user import User
from platform_core.core.redis import AsyncRedis
from platform_core.core.schemas.auth import SessionInfo
from platform_core.core.security import (
    decode_token_unverified_denylist,
    revoke_session,
    verify_and_update_password,
)

_LIFETIME_SECONDS = settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60


def _key(user_id: uuid.UUID | str) -> str:
    return f"sessions:{user_id}"


async def remember(redis: AsyncRedis, refresh_token: str, user_agent: str | None) -> None:
    """Call whenever a refresh token is issued."""
    payload = decode_token_unverified_denylist(refresh_token, TOKEN_TYPE_REFRESH)
    key, sid = _key(payload["sub"]), str(payload["sid"])
    now = datetime.now(UTC).isoformat()
    known = await redis.hget(key, sid)
    entry = {
        "user_agent": (user_agent or "")[:300],
        "ver": payload["ver"],
        "created_at": json.loads(known)["created_at"] if known else now,
        "last_seen_at": now,
    }
    await redis.hset(key, sid, json.dumps(entry))
    await redis.expire(key, _LIFETIME_SECONDS)


async def list_active(redis: AsyncRedis, user: User, current_sid: str | None) -> list[SessionInfo]:
    """Newest first. Drops sessions that were signed out, revoked or outdated."""
    key = _key(user.id)
    active = []
    for sid, raw in (await redis.hgetall(key)).items():
        entry = json.loads(raw)
        seen = datetime.fromisoformat(entry["last_seen_at"])
        if (
            entry["ver"] != user.token_version
            or (datetime.now(UTC) - seen).total_seconds() > _LIFETIME_SECONDS
            or await redis.exists(f"{DENYLIST_KEY_PREFIX}sid:{sid}")
        ):
            await redis.hdel(key, sid)
            continue
        active.append(
            SessionInfo(
                id=sid,
                user_agent=entry["user_agent"],
                created_at=entry["created_at"],
                last_seen_at=seen,
                current=sid == current_sid,
            )
        )
    return sorted(active, key=lambda s: s.last_seen_at, reverse=True)


async def revoke(redis: AsyncRedis, user_id: uuid.UUID, sid: str) -> bool:
    """False when `sid` is not one of this user's sessions."""
    if not await redis.hdel(_key(user_id), sid):
        return False
    await revoke_session(sid, redis)
    return True


async def forget_all(redis: AsyncRedis, user_id: uuid.UUID) -> None:
    await redis.delete(_key(user_id))


async def check_password(redis: AsyncRedis, user: User, password: str) -> None:
    """Re-entry for a signed-in user. Limited per account, so a stolen access token cannot be
    used to guess the password."""
    key = f"password-check:{user.id}"
    attempts = await redis.incr(key)
    if attempts == 1:
        await redis.expire(key, 900)
    if attempts > 10:
        raise TooManyAttempts()
    valid = (
        user.hashed_password is not None
        and (await asyncio.to_thread(verify_and_update_password, password, user.hashed_password))[0]
    )
    if not valid:
        # 403, not 401: the client treats 401 as an expired session.
        raise PermissionDenied("Incorrect password.")
    await redis.delete(key)
