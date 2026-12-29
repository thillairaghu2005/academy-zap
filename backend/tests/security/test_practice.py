"""Practice access rules: staff-only writes, drafts hidden, public profiles are opt-in,
carry nothing private and disappear with the account."""

from httpx import AsyncClient
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from platform_core.core.models.audit_log import AuditLog
from platform_core.core.models.user import User
from tests.conftest import register_and_login


async def _auth(client: AsyncClient, email: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {await register_and_login(client, email)}"}


async def test_staff_only_writes_and_hidden_drafts(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    author = await _auth(client, "author@example.com")
    learner = await _auth(client, "learner@example.com")
    await db_session.execute(
        update(User).where(User.email == "author@example.com").values(role="author")
    )
    await db_session.commit()
    mentor = {"name": "A Mentor"}
    interview = {"title": "System design", "duration_minutes": 60}

    for url, body in (("/api/v1/admin/mentors", mentor), ("/api/v1/admin/interviews", interview)):
        assert (await client.post(url, json=body)).status_code == 401
        assert (await client.post(url, headers=learner, json=body)).status_code == 403
        assert (await client.get(url, headers=learner)).status_code == 403
        assert (await client.post(url, headers=author, json=body)).status_code == 201

    # Drafts stay hidden.
    assert (await client.get("/api/v1/mentors")).json() == []
    assert (await client.get("/api/v1/interviews", headers=learner)).json() == []
    assert (await client.get("/api/v1/interviews")).status_code == 401
    mentor_id = (await client.get("/api/v1/admin/mentors", headers=author)).json()[0]["id"]
    assert (await client.get(f"/api/v1/mentors/{mentor_id}")).status_code == 404
    url = f"/api/v1/admin/mentors/{mentor_id}"
    published = {**mentor, "published": True}
    assert (await client.put(url, headers=author, json=published)).status_code == 200
    assert (await client.get(f"/api/v1/mentors/{mentor_id}")).status_code == 200

    actions = set(await db_session.scalars(select(AuditLog.action)))
    assert {"mentor.create", "mentor.update", "interview.create"} <= actions


async def test_public_profile_is_opt_in_private_and_deletable(client: AsyncClient) -> None:
    owner = await _auth(client, "owner@example.com")
    other = await _auth(client, "other@example.com")
    body = {"name": "Real Name", "bio": "private bio", "handle": "owner-1", "public_name": "Nick"}

    assert (await client.put("/api/v1/me/profile", headers=owner, json=body)).status_code == 200
    # Off until switched on.
    assert (await client.get("/api/v1/u/owner-1")).status_code == 404
    script = {**body, "links": [{"label": "x", "url": "javascript:alert(1)"}]}
    assert (await client.put("/api/v1/me/profile", headers=owner, json=script)).status_code == 422
    on = {**body, "public": True}
    assert (await client.put("/api/v1/me/profile", headers=owner, json=on)).status_code == 200
    public = (await client.get("/api/v1/u/owner-1")).json()
    assert public == {"handle": "owner-1", "name": "Nick", "credentials": [], "problems": []}

    # Nobody else can take the handle or confirm the owner's photo key.
    taken = {"name": "X", "handle": "owner-1"}
    assert (await client.put("/api/v1/me/profile", headers=other, json=taken)).status_code == 409
    key = {"key": "profiles/someone-else/" + "0" * 32 + ".png"}
    photo = await client.put("/api/v1/me/profile/photo", headers=other, json=key)
    assert photo.status_code == 422

    deleted = await client.post(
        "/api/v1/me/account/delete", headers=owner, json={"password": "correct-horse-4"}
    )
    assert deleted.status_code == 204
    assert (await client.get("/api/v1/u/owner-1")).status_code == 404
