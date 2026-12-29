"""Token, session and deletion rules of the account slice."""

from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from platform_core.core.models.password_token import PasswordSetToken
from platform_core.core.models.user import User
from platform_core.core.services import password_links
from tests.conftest import register_and_login

API = "/api/v1"
PASSWORD = "correct-horse-4"


@pytest.fixture
def links(monkeypatch: pytest.MonkeyPatch) -> dict[str, str]:
    """The logged links, by event."""
    logged: dict[str, str] = {}
    monkeypatch.setattr(
        password_links,
        "_log_link",
        lambda event, url: logged.__setitem__(event, url.split("#token=")[1]),
    )
    return logged


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


async def test_reset_is_silent_single_use_and_ends_sessions(
    client: AsyncClient, links: dict[str, str]
) -> None:
    access = await register_and_login(client, "reset@example.com")
    request = f"{API}/auth/password-reset/request"
    unknown = await client.post(request, json={"email": "nobody@example.com"})
    assert "password_reset_link" not in links
    known = await client.post(request, json={"email": "reset@example.com"})
    assert (unknown.status_code, unknown.content) == (known.status_code, known.content)

    token = links["password_reset_link"]
    confirm = f"{API}/auth/password-reset/confirm"
    body = {"token": token, "password": "a-new-password"}
    # A reset token is not a set-password token.
    assert (await client.post(f"{API}/auth/set-password", json=body)).status_code == 400
    assert (await client.post(confirm, json=body)).status_code == 204
    assert (await client.post(confirm, json=body)).status_code == 400
    assert (await client.get(f"{API}/auth/me", headers=_auth(access))).status_code == 401


async def test_expired_reset_token_is_refused(
    client: AsyncClient, db_session: AsyncSession, links: dict[str, str]
) -> None:
    await register_and_login(client, "late@example.com")
    await client.post(f"{API}/auth/password-reset/request", json={"email": "late@example.com"})
    await db_session.execute(
        update(PasswordSetToken).values(expires_at=datetime.now(UTC) - timedelta(seconds=1))
    )
    body = {"token": links["password_reset_link"], "password": "a-new-password"}
    response = await client.post(f"{API}/auth/password-reset/confirm", json=body)
    assert response.status_code == 400


async def test_only_the_owner_can_verify_their_email(
    client: AsyncClient, links: dict[str, str]
) -> None:
    other = await register_and_login(client, "other@example.com")
    owner = await register_and_login(client, "owner@example.com")
    body = {"token": links["email_verification_link"]}
    confirm = f"{API}/auth/verify-email/confirm"
    assert (await client.post(confirm, json=body, headers=_auth(other))).status_code == 400
    assert (await client.post(confirm, json=body, headers=_auth(owner))).status_code == 204
    account = await client.get(f"{API}/me/account", headers=_auth(owner))
    assert account.json()["email_verified"] is True


async def test_sessions_are_private_and_revocable(client: AsyncClient) -> None:
    mine = await register_and_login(client, "sessions@example.com")
    stranger = await register_and_login(client, "stranger@example.com")
    listed = (await client.get(f"{API}/auth/sessions", headers=_auth(mine))).json()
    # Registering and signing in are two sessions.
    assert [s["current"] for s in listed] == [True, False]
    spare = f"{API}/auth/sessions/{listed[1]['id']}"
    assert (await client.delete(spare, headers=_auth(stranger))).status_code == 404
    assert (await client.delete(spare, headers=_auth(mine))).status_code == 204

    url = f"{API}/auth/sessions/revoke-others"
    assert (await client.post(url, headers=_auth(mine))).status_code == 204
    # The old access token is spent; the reissued cookie carries on the same session.
    assert (await client.get(f"{API}/auth/me", headers=_auth(mine))).status_code == 401


async def test_delete_needs_the_password_and_anonymises(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    access = await register_and_login(client, "gone@example.com")
    ticket = {"subject": "Help me", "category": "other", "priority": "low", "body": "x" * 20}
    await client.post(f"{API}/support/tickets", json=ticket, headers=_auth(access))
    exported = (await client.get(f"{API}/me/account/export", headers=_auth(access))).json()
    assert exported["account"]["email"] == "gone@example.com"
    assert len(exported["support_message"]) == 1
    assert "password_set_token" not in exported and "staff_note" not in exported

    url = f"{API}/me/account/delete"
    wrong = await client.post(url, json={"password": "nope-nope"}, headers=_auth(access))
    assert wrong.status_code == 403
    done = await client.post(url, json={"password": PASSWORD}, headers=_auth(access))
    assert done.status_code == 204
    assert (await client.get(f"{API}/auth/me", headers=_auth(access))).status_code == 401
    user = await db_session.scalar(select(User).where(User.display_name == "Deleted user"))
    assert user is not None and user.email.endswith("@deleted.invalid") and not user.is_active
