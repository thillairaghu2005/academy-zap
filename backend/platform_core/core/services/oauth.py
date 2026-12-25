"""Google and GitHub sign-in: authorization code flow with state and PKCE."""

import base64
import hashlib
import secrets
import uuid
from dataclasses import dataclass
from urllib.parse import urlencode

import httpx
from pydantic import SecretStr
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from platform_core.core.config import settings
from platform_core.core.exceptions import OAuthFailed
from platform_core.core.models.oauth_account import OAuthAccount
from platform_core.core.models.user import User
from platform_core.core.rbac import Role
from platform_core.core.repositories.user import UserRepository


@dataclass(frozen=True)
class Provider:
    authorize_url: str
    token_url: str
    scope: str


@dataclass(frozen=True)
class Identity:
    provider_user_id: str
    email: str  # verified by the provider
    display_name: str


PROVIDERS = {
    "google": Provider(
        "https://accounts.google.com/o/oauth2/v2/auth",
        "https://oauth2.googleapis.com/token",
        "openid email profile",
    ),
    "github": Provider(
        "https://github.com/login/oauth/authorize",
        "https://github.com/login/oauth/access_token",
        "read:user user:email",
    ),
}


def _credentials(provider: str) -> tuple[str, SecretStr]:
    if provider == "google":
        return settings.GOOGLE_CLIENT_ID, settings.GOOGLE_CLIENT_SECRET
    return settings.GITHUB_CLIENT_ID, settings.GITHUB_CLIENT_SECRET


def is_configured(provider: str) -> bool:
    if provider not in PROVIDERS:
        return False
    client_id, secret = _credentials(provider)
    return bool(client_id and secret.get_secret_value())


def redirect_uri(provider: str) -> str:
    """Goes through the frontend proxy, so cookies stay first-party."""
    return f"{settings.FRONTEND_URL}/api/backend/auth/oauth/{provider}/callback"


def authorize_url(provider: str, state: str, verifier: str) -> str:
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest())
    query = {
        "client_id": _credentials(provider)[0],
        "redirect_uri": redirect_uri(provider),
        "response_type": "code",
        "scope": PROVIDERS[provider].scope,
        "state": state,
        "code_challenge": challenge.decode().rstrip("="),
        "code_challenge_method": "S256",
    }
    return f"{PROVIDERS[provider].authorize_url}?{urlencode(query)}"


def new_state() -> tuple[str, str]:
    return secrets.token_urlsafe(24), secrets.token_urlsafe(48)


async def fetch_identity(provider: str, code: str, verifier: str) -> Identity:
    """Exchange the code and read the profile. Only a provider-verified email is accepted."""
    client_id, secret = _credentials(provider)
    try:
        async with httpx.AsyncClient(timeout=10, headers={"accept": "application/json"}) as http:
            token = await http.post(
                PROVIDERS[provider].token_url,
                data={
                    "grant_type": "authorization_code",
                    "client_id": client_id,
                    "client_secret": secret.get_secret_value(),
                    "code": code,
                    "code_verifier": verifier,
                    "redirect_uri": redirect_uri(provider),
                },
            )
            token.raise_for_status()
            http.headers["authorization"] = f"Bearer {token.json()['access_token']}"

            async def get(url: str) -> object:
                response = await http.get(url)
                response.raise_for_status()
                return response.json()

            if provider == "google":
                info = await get("https://openidconnect.googleapis.com/v1/userinfo")
                assert isinstance(info, dict)
                if info.get("email_verified") is not True:
                    raise OAuthFailed()
                return Identity(str(info["sub"]), info["email"], info.get("name") or info["email"])

            profile = await get("https://api.github.com/user")
            emails = await get("https://api.github.com/user/emails")
            assert isinstance(profile, dict) and isinstance(emails, list)
            email = next((e["email"] for e in emails if e["primary"] and e["verified"]), None)
            if email is None:
                raise OAuthFailed()
            return Identity(str(profile["id"]), email, profile.get("name") or profile["login"])
    except (httpx.HTTPError, KeyError, ValueError, AssertionError) as exc:
        raise OAuthFailed() from exc


async def sign_in(session: AsyncSession, provider: str, identity: Identity) -> User:
    """Find, link or create the account for a provider identity."""
    link = await session.scalar(
        select(OAuthAccount).where(
            OAuthAccount.provider == provider,
            OAuthAccount.provider_user_id == identity.provider_user_id,
        )
    )
    users = UserRepository(session)
    if link is not None:
        user = await users.get_by_id(link.user_id)
    else:
        email = identity.email.lower()
        user = await users.get_by_email(email)
        if user is None:
            user = await users.create(
                User(
                    id=uuid.uuid4(),
                    email=email,
                    display_name=identity.display_name[:120],
                    hashed_password=None,
                    role=Role.STUDENT,
                    email_verified=True,
                )
            )
        elif not user.email_verified:
            # Whoever registered this address never proved they own it: drop their password
            # and sessions before handing the account to the real owner.
            user.hashed_password = None
            user.token_version += 1
            user.email_verified = True
        session.add(
            OAuthAccount(
                provider=provider, provider_user_id=identity.provider_user_id, user_id=user.id
            )
        )

    if user is None or not user.is_active:
        raise OAuthFailed()
    await session.commit()
    return user
