"""Auth business logic (fastapi-backend-sop.md §1: business logic lives only in services/)."""

import asyncio
import uuid
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from platform_core.core.exceptions import (
    EmailAlreadyRegistered,
    InvalidCredentials,
    TooManyAttempts,
)
from platform_core.core.models.user import User
from platform_core.core.rate_limits import LOGIN_PER_EMAIL_LIMIT
from platform_core.core.rbac import Role
from platform_core.core.redis import AsyncRedis
from platform_core.core.repositories.user import UserRepository
from platform_core.core.schemas.auth import RegisterInput, TokenPair
from platform_core.core.security import (
    DUMMY_PASSWORD_HASH,
    consume_refresh_token,
    create_access_token,
    create_refresh_token,
    hash_password,
    revoke_session,
    session_id_of,
    verify_and_update_password,
)


class AuthService:
    def __init__(self, session: AsyncSession, redis: AsyncRedis) -> None:
        self._session = session
        self._redis = redis
        self._users = UserRepository(session)

    async def register(self, data: RegisterInput) -> User:
        existing = await self._users.get_by_email(data.email)
        if existing is not None:
            raise EmailAlreadyRegistered()

        user = User(
            id=uuid.uuid4(),
            email=data.email.lower(),
            display_name=data.display_name,
            hashed_password=await asyncio.to_thread(hash_password, data.password),
            role=Role.STUDENT,
            last_active_at=datetime.now(UTC),
        )
        await self._users.create(user)
        await self._session.commit()
        return user

    async def authenticate(self, email: str, password: str) -> User:
        await self._throttle_email(email.lower())
        user = await self._users.get_by_email(email)
        valid, new_hash = await asyncio.to_thread(
            verify_and_update_password,
            password,
            (user.hashed_password if user else None) or DUMMY_PASSWORD_HASH,
        )
        if user is None or user.hashed_password is None or not user.is_active or not valid:
            raise InvalidCredentials()
        await self._redis.delete(f"login:email:{email.lower()}")
        if new_hash:
            user.hashed_password = new_hash
        await self.touch(user)
        return user

    async def touch(self, user: User) -> None:
        user.last_active_at = datetime.now(UTC)
        await self._session.commit()

    async def _throttle_email(self, email: str) -> None:
        """Per-account limit on failures (a success clears it), so rotating source IPs does not
        help a password guesser."""
        key = f"login:email:{email}"
        attempts = await self._redis.incr(key)
        if attempts == 1:
            await self._redis.expire(key, LOGIN_PER_EMAIL_LIMIT.seconds)
        if attempts > LOGIN_PER_EMAIL_LIMIT.times:
            raise TooManyAttempts()

    def issue_tokens(self, user: User, sid: str | None = None) -> tuple[TokenPair, str]:
        sid = sid or str(uuid.uuid4())
        access, _ = create_access_token(
            user_id=user.id, role=Role(user.role), sid=sid, ver=user.token_version
        )
        refresh, _ = create_refresh_token(user_id=user.id, sid=sid, ver=user.token_version)
        return TokenPair(access_token=access), refresh

    async def refresh(self, refresh_token: str) -> tuple[TokenPair, str]:
        payload = await consume_refresh_token(refresh_token, self._redis)
        user = await self._users.get_by_id(uuid.UUID(str(payload["sub"])))
        if user is None or not user.is_active or payload.get("ver") != user.token_version:
            raise InvalidCredentials()
        await self.touch(user)
        return self.issue_tokens(user, str(payload["sid"]))

    async def logout(self, *tokens: str | None) -> None:
        for sid in {session_id_of(token) for token in tokens if token}:
            if sid:
                await revoke_session(sid, self._redis)
