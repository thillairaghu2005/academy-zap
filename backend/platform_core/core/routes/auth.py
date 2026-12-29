"""Auth routes — thin: parse via schema, call one service method, translate exceptions
(fastapi-backend-sop.md §11.3). Rate-limited per §9.2 (the credential-stuffing target).
"""

import asyncio
import secrets
from typing import Annotated
from urllib.parse import quote, unquote

from fastapi import APIRouter, Cookie, Depends, Header, Query, Response
from fastapi.responses import RedirectResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from platform_core.core.config import settings
from platform_core.core.constants import REFRESH_COOKIE_NAME
from platform_core.core.deps import CurrentUser, DbSession, RedisClient
from platform_core.core.exceptions import NotAuthenticated, OAuthFailed, ResourceNotFound
from platform_core.core.rate_limiting import CompatibleRateLimiter
from platform_core.core.rate_limits import AUTH_RATE_LIMIT, REFRESH_RATE_LIMIT
from platform_core.core.schemas.auth import (
    ChangePasswordInput,
    LoginInput,
    RegisterInput,
    ResetRequestInput,
    SessionInfo,
    SessionState,
    SetPasswordInput,
    TokenPair,
    VerifyEmailInput,
)
from platform_core.core.schemas.user import UserRead
from platform_core.core.security import hash_password, session_id_of
from platform_core.core.services import oauth, password_links, sessions
from platform_core.core.services.auth import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])
_bearer_scheme = HTTPBearer(auto_error=False)
REFRESH_COOKIE_PATH = "/api/v1/auth"
OAUTH_COOKIE_NAME = "zapsters_oauth"
OAUTH_NEXT_COOKIE_NAME = "zapsters_oauth_next"

_auth_rate_limit = CompatibleRateLimiter(
    times=AUTH_RATE_LIMIT.times,
    seconds=AUTH_RATE_LIMIT.seconds,
)
_refresh_rate_limit = CompatibleRateLimiter(
    times=REFRESH_RATE_LIMIT.times,
    seconds=REFRESH_RATE_LIMIT.seconds,
)
UserAgent = Annotated[str | None, Header()]


@router.post("/register", response_model=SessionState, dependencies=[Depends(_auth_rate_limit)])
async def register(
    data: RegisterInput,
    session: DbSession,
    redis: RedisClient,
    response: Response,
    user_agent: UserAgent = None,
) -> SessionState:
    service = AuthService(session, redis)
    user = await service.register(data)
    await password_links.send_verification(session, user)
    tokens, refresh_token = service.issue_tokens(user)
    await sessions.remember(redis, refresh_token, user_agent)
    _set_refresh_cookie(response, refresh_token)
    return SessionState(user=UserRead.model_validate(user), tokens=tokens)


@router.post("/login", response_model=SessionState, dependencies=[Depends(_auth_rate_limit)])
async def login(
    data: LoginInput,
    session: DbSession,
    redis: RedisClient,
    response: Response,
    user_agent: UserAgent = None,
) -> SessionState:
    service = AuthService(session, redis)
    user = await service.authenticate(data.email, data.password)
    tokens, refresh_token = service.issue_tokens(user)
    await sessions.remember(redis, refresh_token, user_agent)
    _set_refresh_cookie(response, refresh_token)
    return SessionState(user=UserRead.model_validate(user), tokens=tokens)


@router.post("/set-password", status_code=204, dependencies=[Depends(_auth_rate_limit)])
async def set_password(data: SetPasswordInput, session: DbSession) -> None:
    """Public: consumes the one-time link an admin copied for an imported user."""
    await password_links.consume(session, data.token, data.password)


@router.post(
    "/password-reset/request", status_code=204, dependencies=[Depends(_auth_rate_limit)]
)
async def request_password_reset(
    data: ResetRequestInput, session: DbSession, redis: RedisClient
) -> None:
    """Public. The answer is the same whether or not the account exists."""
    key = f"reset:email:{data.email.lower()}"
    attempts = await redis.incr(key)
    if attempts == 1:
        await redis.expire(key, 3600)
    if attempts <= 3:
        await password_links.send_reset(session, data.email)


@router.post(
    "/password-reset/confirm", status_code=204, dependencies=[Depends(_auth_rate_limit)]
)
async def confirm_password_reset(data: SetPasswordInput, session: DbSession) -> None:
    await password_links.reset(session, data.token, data.password)


@router.post("/verify-email/request", status_code=204, dependencies=[Depends(_auth_rate_limit)])
async def request_email_verification(session: DbSession, user: CurrentUser) -> None:
    await password_links.send_verification(session, user)


@router.post("/verify-email/confirm", status_code=204, dependencies=[Depends(_auth_rate_limit)])
async def confirm_email_verification(
    data: VerifyEmailInput, session: DbSession, user: CurrentUser
) -> None:
    await password_links.verify_email(session, data.token, user.id)


def _sid(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)],
) -> str | None:
    """Only used next to `CurrentUser`, which has already checked the token."""
    return session_id_of(credentials.credentials) if credentials else None


CurrentSid = Annotated[str | None, Depends(_sid)]


async def _end_other_sessions(
    session: DbSession,
    redis: RedisClient,
    response: Response,
    user: CurrentUser,
    sid: str | None,
    user_agent: str | None,
) -> None:
    """Bumping `token_version` ends every session, listed or not; this one is then reissued.
    The client's next call gets a 401 and refreshes with the new cookie."""
    user.token_version += 1
    await session.commit()
    await sessions.forget_all(redis, user.id)
    _, refresh_token = AuthService(session, redis).issue_tokens(user, sid)
    await sessions.remember(redis, refresh_token, user_agent)
    _set_refresh_cookie(response, refresh_token)


@router.post("/password", status_code=204, dependencies=[Depends(_auth_rate_limit)])
async def change_password(
    data: ChangePasswordInput,
    session: DbSession,
    redis: RedisClient,
    response: Response,
    user: CurrentUser,
    sid: CurrentSid,
    user_agent: UserAgent = None,
) -> None:
    await sessions.check_password(redis, user, data.current_password)
    user.hashed_password = await asyncio.to_thread(hash_password, data.new_password)
    await _end_other_sessions(session, redis, response, user, sid, user_agent)


@router.get("/sessions", response_model=list[SessionInfo])
async def list_sessions(
    redis: RedisClient, user: CurrentUser, sid: CurrentSid
) -> list[SessionInfo]:
    return await sessions.list_active(redis, user, sid)


@router.post("/sessions/revoke-others", status_code=204)
async def revoke_other_sessions(
    session: DbSession,
    redis: RedisClient,
    response: Response,
    user: CurrentUser,
    sid: CurrentSid,
    user_agent: UserAgent = None,
) -> None:
    await _end_other_sessions(session, redis, response, user, sid, user_agent)


@router.delete("/sessions/{session_id}", status_code=204)
async def revoke_one_session(session_id: str, redis: RedisClient, user: CurrentUser) -> None:
    if not await sessions.revoke(redis, user.id, session_id):
        raise ResourceNotFound()


@router.post("/refresh", response_model=TokenPair, dependencies=[Depends(_refresh_rate_limit)])
async def refresh(
    session: DbSession,
    redis: RedisClient,
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=REFRESH_COOKIE_NAME),
    user_agent: UserAgent = None,
) -> TokenPair:
    if refresh_token is None:
        raise NotAuthenticated()
    service = AuthService(session, redis)
    tokens, rotated_refresh_token = await service.refresh(refresh_token)
    await sessions.remember(redis, rotated_refresh_token, user_agent)
    _set_refresh_cookie(response, rotated_refresh_token)
    return tokens


@router.post("/logout", status_code=204)
async def logout(
    session: DbSession,
    redis: RedisClient,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)],
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=REFRESH_COOKIE_NAME),
) -> None:
    service = AuthService(session, redis)
    await service.logout(credentials.credentials if credentials else None, refresh_token)
    response.delete_cookie(
        REFRESH_COOKIE_NAME,
        path=REFRESH_COOKIE_PATH,
        secure=settings.is_production,
        httponly=True,
        samesite="strict",
    )


@router.get("/me", response_model=UserRead)
async def me(current_user: CurrentUser) -> UserRead:
    return UserRead.model_validate(current_user)


@router.get("/oauth/providers")
async def oauth_providers() -> list[str]:
    return [name for name in oauth.PROVIDERS if oauth.is_configured(name)]


@router.get("/oauth/{provider}/start", dependencies=[Depends(_refresh_rate_limit)])
async def oauth_start(provider: str, next_path: str = Query("", alias="next")) -> RedirectResponse:
    if not oauth.is_configured(provider):
        raise ResourceNotFound()
    state, verifier = oauth.new_state()
    response = RedirectResponse(oauth.authorize_url(provider, state, verifier), status_code=302)
    # lax, not strict: the cookie must come back on the provider's cross-site redirect.
    response.set_cookie(
        OAUTH_COOKIE_NAME,
        f"{provider}.{state}.{verifier}",
        max_age=600,
        path=REFRESH_COOKIE_PATH,
        secure=settings.is_production,
        httponly=True,
        samesite="lax",
    )
    encoded_next = quote(next_path, safe="")
    # Capped after encoding: browsers silently drop oversized cookies.
    if encoded_next and len(encoded_next) <= 2048:
        response.set_cookie(
            OAUTH_NEXT_COOKIE_NAME,
            encoded_next,
            max_age=600,
            path=REFRESH_COOKIE_PATH,
            secure=settings.is_production,
            httponly=True,
            samesite="lax",
        )
    else:
        response.delete_cookie(OAUTH_NEXT_COOKIE_NAME, path=REFRESH_COOKIE_PATH)
    return response


@router.get("/oauth/{provider}/callback", dependencies=[Depends(_refresh_rate_limit)])
async def oauth_callback(
    provider: str,
    session: DbSession,
    redis: RedisClient,
    code: str = "",
    state: str = "",
    oauth_cookie: str | None = Cookie(default=None, alias=OAUTH_COOKIE_NAME),
    next_cookie: str | None = Cookie(default=None, alias=OAUTH_NEXT_COOKIE_NAME),
    user_agent: UserAgent = None,
) -> RedirectResponse:
    failed = RedirectResponse(f"{settings.FRONTEND_URL}/login?error=oauth", status_code=302)
    failed.delete_cookie(OAUTH_COOKIE_NAME, path=REFRESH_COOKIE_PATH)
    failed.delete_cookie(OAUTH_NEXT_COOKIE_NAME, path=REFRESH_COOKIE_PATH)

    # The login page validates `next`; here it only ever travels as an encoded query value.
    next_query = f"next={quote(unquote(next_cookie), safe='')}" if next_cookie else ""
    if next_query:
        failed.headers["location"] += f"&{next_query}"

    expected_provider, _, rest = (oauth_cookie or "").partition(".")
    expected_state, _, verifier = rest.partition(".")
    if (
        not oauth.is_configured(provider)
        or not code
        or not verifier
        or expected_provider != provider
        or not secrets.compare_digest(state.encode(), expected_state.encode())
    ):
        return failed
    try:
        identity = await oauth.fetch_identity(provider, code, verifier)
        user = await oauth.sign_in(session, provider, identity)
    except OAuthFailed:
        return failed

    # The page that loads next trades this cookie for an access token.
    service = AuthService(session, redis)
    await service.touch(user)
    _, refresh_token = service.issue_tokens(user)
    await sessions.remember(redis, refresh_token, user_agent)
    target = f"/login?{next_query}" if next_query else "/dashboard"
    response = RedirectResponse(f"{settings.FRONTEND_URL}{target}", status_code=302)
    response.delete_cookie(OAUTH_COOKIE_NAME, path=REFRESH_COOKIE_PATH)
    response.delete_cookie(OAUTH_NEXT_COOKIE_NAME, path=REFRESH_COOKIE_PATH)
    _set_refresh_cookie(response, refresh_token)
    return response


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    response.set_cookie(
        REFRESH_COOKIE_NAME,
        refresh_token,
        max_age=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path=REFRESH_COOKIE_PATH,
        secure=settings.is_production,
        httponly=True,
        samesite="strict",
    )
