"""Auth routes — thin: parse via schema, call one service method, translate exceptions
(fastapi-backend-sop.md §11.3). Rate-limited per §9.2 (the credential-stuffing target).
"""

import secrets
from typing import Annotated
from urllib.parse import quote, unquote

from fastapi import APIRouter, Cookie, Depends, Query, Response
from fastapi.responses import RedirectResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from platform_core.core.config import settings
from platform_core.core.constants import REFRESH_COOKIE_NAME
from platform_core.core.deps import CurrentUser, DbSession, RedisClient
from platform_core.core.exceptions import NotAuthenticated, OAuthFailed, ResourceNotFound
from platform_core.core.rate_limiting import CompatibleRateLimiter
from platform_core.core.rate_limits import AUTH_RATE_LIMIT, REFRESH_RATE_LIMIT
from platform_core.core.schemas.auth import (
    LoginInput,
    RegisterInput,
    SessionState,
    SetPasswordInput,
    TokenPair,
)
from platform_core.core.schemas.user import UserRead
from platform_core.core.services import oauth, password_links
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


@router.post("/register", response_model=SessionState, dependencies=[Depends(_auth_rate_limit)])
async def register(
    data: RegisterInput, session: DbSession, redis: RedisClient, response: Response
) -> SessionState:
    service = AuthService(session, redis)
    user = await service.register(data)
    tokens, refresh_token = service.issue_tokens(user)
    _set_refresh_cookie(response, refresh_token)
    return SessionState(user=UserRead.model_validate(user), tokens=tokens)


@router.post("/login", response_model=SessionState, dependencies=[Depends(_auth_rate_limit)])
async def login(
    data: LoginInput, session: DbSession, redis: RedisClient, response: Response
) -> SessionState:
    service = AuthService(session, redis)
    user = await service.authenticate(data.email, data.password)
    tokens, refresh_token = service.issue_tokens(user)
    _set_refresh_cookie(response, refresh_token)
    return SessionState(user=UserRead.model_validate(user), tokens=tokens)


@router.post("/set-password", status_code=204, dependencies=[Depends(_auth_rate_limit)])
async def set_password(data: SetPasswordInput, session: DbSession) -> None:
    """Public: consumes the one-time link an admin copied for an imported user."""
    await password_links.consume(session, data.token, data.password)


@router.post("/refresh", response_model=TokenPair, dependencies=[Depends(_refresh_rate_limit)])
async def refresh(
    session: DbSession,
    redis: RedisClient,
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=REFRESH_COOKIE_NAME),
) -> TokenPair:
    if refresh_token is None:
        raise NotAuthenticated()
    service = AuthService(session, redis)
    tokens, rotated_refresh_token = await service.refresh(refresh_token)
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
