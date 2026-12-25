"""Google/GitHub sign-in against a faked provider."""

from urllib.parse import parse_qs, urlsplit

import pytest
from httpx import AsyncClient
from pydantic import SecretStr

from platform_core.core.config import settings
from platform_core.core.services import oauth


@pytest.fixture(autouse=True)
def fake_google(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "id")
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_SECRET", SecretStr("secret"))

    async def identity(provider: str, code: str, verifier: str) -> oauth.Identity:
        return oauth.Identity("g-1", "Victim@Example.com", "Real Owner")

    monkeypatch.setattr(oauth, "fetch_identity", identity)


async def _sign_in(client: AsyncClient, state: str | None = None, next_path: str = "") -> str:
    start = await client.get("/api/v1/auth/oauth/google/start", params={"next": next_path})
    real_state = parse_qs(urlsplit(start.headers["location"]).query)["state"][0]
    done = await client.get(
        "/api/v1/auth/oauth/google/callback", params={"code": "c", "state": state or real_state}
    )
    return done.headers["location"]


@pytest.mark.asyncio
async def test_wrong_state_is_refused(client: AsyncClient) -> None:
    assert (await _sign_in(client, "forged")).endswith("/login?error=oauth")
    assert "zapsters_refresh" not in client.cookies


@pytest.mark.asyncio
async def test_pre_registered_account_is_taken_back_by_the_owner(client: AsyncClient) -> None:
    body = {"display_name": "M", "email": "victim@example.com", "password": "correct-horse-9"}
    attacker = (await client.post("/api/v1/auth/register", json=body)).json()["tokens"]
    client.cookies.clear()

    assert (await _sign_in(client)).endswith("/dashboard")

    old = {"authorization": f"Bearer {attacker['access_token']}"}
    assert (await client.get("/api/v1/auth/me", headers=old)).status_code == 401
    login = await client.post(
        "/api/v1/auth/login", json={"email": body["email"], "password": body["password"]}
    )
    assert login.status_code == 401


@pytest.mark.asyncio
async def test_next_survives_sign_in_without_changing_the_host(client: AsyncClient) -> None:
    hostile = "https://evil.example/x?a=1&b=;"
    target = urlsplit(await _sign_in(client, next_path=hostile))

    assert target.netloc == urlsplit(settings.FRONTEND_URL).netloc
    assert target.path == "/login"
    assert parse_qs(target.query) == {"next": [hostile]}
    assert "zapsters_oauth_next" not in client.cookies
