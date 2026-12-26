"""Phase 5 access rules: own tickets only, internal notes hidden, admin routes guarded,
set-password links single use."""

import uuid

from httpx import AsyncClient
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from platform_core.core.models.user import User
from tests.conftest import register_and_login


async def _auth(client: AsyncClient, email: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {await register_and_login(client, email)}"}


async def _admin(client: AsyncClient, db_session: AsyncSession) -> dict[str, str]:
    headers = await _auth(client, "boss@example.com")
    await db_session.execute(
        update(User).where(User.email == "boss@example.com").values(role="admin")
    )
    await db_session.commit()
    return headers


async def test_tickets_are_private_and_notes_hidden(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    admin = await _admin(client, db_session)
    owner = await _auth(client, "owner@example.com")
    other = await _auth(client, "other@example.com")
    created = await client.post(
        "/api/v1/support/tickets",
        headers=owner,
        json={
            "subject": "Video stops",
            "category": "courses",
            "priority": "low",
            "body": "It stops after two minutes.",
        },
    )
    assert created.status_code == 201
    ticket_id = created.json()["id"]
    url = f"/api/v1/support/tickets/{ticket_id}"

    assert (await client.get(url, headers=other)).status_code == 404
    reply = await client.post(f"{url}/replies", headers=other, json={"body": "hi"})
    assert reply.status_code == 404

    note = await client.post(
        f"/api/v1/admin/support/tickets/{ticket_id}/replies",
        headers=admin,
        json={"body": "secret", "internal_note": True},
    )
    assert note.status_code == 200 and note.json()["status"] == "open"
    assert "secret" not in (await client.get(url, headers=owner)).text
    assert "secret" not in (await client.get("/api/v1/support/tickets", headers=owner)).text
    refused = await client.post(
        f"{url}/replies", headers=owner, json={"body": "x", "internal_note": True}
    )
    assert refused.status_code == 422


async def test_admin_routes_refuse_learners(client: AsyncClient) -> None:
    learner = await _auth(client, "learner@example.com")
    uid = uuid.uuid4()
    for method, path in [
        ("GET", "/admin/support/tickets"),
        ("GET", "/admin/support/tickets/tkt-1001"),
        ("GET", "/admin/support/agents"),
        ("GET", "/admin/users"),
        ("GET", "/admin/users/export"),
        ("GET", "/admin/users/tags"),
        ("GET", f"/admin/users/{uid}"),
        ("GET", "/admin/segments"),
        ("DELETE", f"/admin/segments/{uid}"),
        ("POST", f"/admin/users/{uid}/password-link"),
    ]:
        response = await client.request(method, f"/api/v1{path}", headers=learner)
        assert response.status_code == 403, path


async def test_imported_user_link_is_single_use_and_export_is_inert(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    admin = await _admin(client, db_session)
    imported = await client.post(
        "/api/v1/admin/users/import",
        headers=admin,
        json={"csv": "email,name,tags\nnew@example.com,=HYPERLINK(1),Cohort A\nbad,x,\n"},
    )
    assert imported.status_code == 200
    row, bad = imported.json()["rows"]
    assert row["status"] == "created" and bad["status"] == "error"
    token = row["password_link"]["url"].split("#token=")[1]

    body = {"token": token, "password": "a-long-password-1"}
    assert (await client.post("/api/v1/auth/set-password", json=body)).status_code == 204
    assert (await client.post("/api/v1/auth/set-password", json=body)).status_code == 400
    login = await client.post(
        "/api/v1/auth/login", json={"email": "new@example.com", "password": body["password"]}
    )
    assert login.status_code == 200
    # Once the account has a password, no admin can mint another link for it.
    again = await client.post(f"/api/v1/admin/users/{row['user_id']}/password-link", headers=admin)
    assert again.status_code == 409

    export = await client.get("/api/v1/admin/users/export?tag=cohort%20a", headers=admin)
    assert "'=HYPERLINK(1)" in export.json()["csv"]
    record = await client.get(f"/api/v1/admin/users/{row['user_id']}", headers=admin)
    assert record.json()["user"]["tags"] == ["cohort a"]


async def test_admin_cannot_write_on_another_admin(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    admin = await _admin(client, db_session)
    peer = User(email="peer@example.com", display_name="Peer", role="admin")
    db_session.add(peer)
    await db_session.commit()
    for path, body in [("password-link", None), ("notes", {"body": "x"})]:
        response = await client.post(
            f"/api/v1/admin/users/{peer.id}/{path}", headers=admin, json=body
        )
        assert response.status_code == 403, path
