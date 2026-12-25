"""Slice 06 §20 — leaderboard security.

The leaderboard is a server-owned projection: the client can never inject entries, spoof a
score/rank, or mutate Redis keys; identity comes from the token; the frozen policy is
enforced server-side; and no private fields are leaked.
"""

import uuid

import fakeredis
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from gamification.context.schema import ProgressContext, RankState, StreakState
from gamification.projections.leaderboard import LeaderboardProjection
from tests.conftest import register_and_login


def _context(
    user_id: uuid.UUID,
    *,
    completion_xp: int = 0,
    mastery_xp: int = 0,
    frozen: bool = False,
) -> ProgressContext:
    streak = StreakState(
        user_id=user_id,
        current_streak_days=1,
        longest_streak_days=1,
        freeze_tokens_available=0,
        momentum_multiplier=1.0,
        last_active_date="2026-01-01",
        status="active",
    )
    rank = RankState(
        user_id=user_id,
        level=1,
        rank_name="Initiate",
        prestige_tier=0,
        completion_xp=completion_xp,
        mastery_xp=mastery_xp,
        rank_progress_pct=0.0,
        percentile_global=0.0,
        percentile_cohort=None,
        specialization_tag=None,
    )
    return ProgressContext(
        context_version=1,
        user_id=user_id,
        computed_at="2026-01-01T00:00:00+00:00",
        rank=rank,
        streak=streak,
        league=None,
        guild=None,
        unresolved_flags=["integrity_review_pending"] if frozen else [],
        freeze_status="frozen_pending_review" if frozen else "live",
    )


@pytest.mark.asyncio
async def test_client_cannot_spoof_user_or_score_via_query_params(
    client: AsyncClient, db_session: AsyncSession, redis: fakeredis.FakeAsyncRedis
) -> None:
    """user_id and score query params are ignored — the board is server-derived."""
    await LeaderboardProjection(redis).update_user(
        _context(uuid.uuid4(), mastery_xp=500), display_name="Alice"
    )

    clean = (await client.get("/api/v1/leaderboards/global")).json()
    spoofed = await client.get(
        "/api/v1/leaderboards/global",
        params={
            "user_id": str(uuid.uuid4()),
            "score": "999999",
            "rank": "1",
        },
    )

    assert spoofed.status_code == 200
    assert spoofed.json() == clean


@pytest.mark.asyncio
async def test_client_cannot_inject_leaderboard_entries(
    client: AsyncClient, redis: fakeredis.FakeAsyncRedis
) -> None:
    """There is no write endpoint — POST/PUT/DELETE are not routed. The projection only changes
    through the authoritative event pipeline, never the browser."""
    for method in ("post", "put", "patch", "delete"):
        response = await getattr(client, method)("/api/v1/leaderboards/global")
        assert response.status_code == 405  # method not allowed

    assert await redis.zcard("leaderboard:global") == 0


@pytest.mark.asyncio
async def test_user_cannot_read_another_users_position(
    client: AsyncClient, db_session: AsyncSession, redis: fakeredis.FakeAsyncRedis
) -> None:
    """`/me` always answers for the token's user — passing another user's id changes nothing."""
    token_a = await register_and_login(client, "lb-sec-a@example.com")
    token_b = await register_and_login(client, "lb-sec-b@example.com")
    me_a = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_a}"})
    me_b = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_b}"})
    user_a = me_a.json()["id"]
    user_b = me_b.json()["id"]
    await LeaderboardProjection(redis).update_user(
        _context(uuid.UUID(user_a), mastery_xp=500), display_name="A"
    )
    await LeaderboardProjection(redis).update_user(
        _context(uuid.UUID(user_b), mastery_xp=300), display_name="B"
    )

    headers_a = {"Authorization": f"Bearer {token_a}"}
    response = await client.get(
        "/api/v1/leaderboards/global/me", headers=headers_a, params={"user_id": user_b}
    )

    assert response.json()["user_id"] == user_a
    assert response.json()["score"] == 300.0  # 0.6 * 500


@pytest.mark.asyncio
async def test_frozen_user_not_visible_to_other_users(
    client: AsyncClient, db_session: AsyncSession, redis: fakeredis.FakeAsyncRedis
) -> None:
    """The frozen policy is server-side — no other user can see a frozen user on the board."""
    token = await register_and_login(client, "lb-sec-viewer@example.com")
    await LeaderboardProjection(redis).update_user(
        _context(uuid.uuid4(), mastery_xp=500, frozen=True), display_name="Frozen"
    )

    board = await client.get(
        "/api/v1/leaderboards/global", headers={"Authorization": f"Bearer {token}"}
    )

    assert board.status_code == 200
    assert board.json()["total"] == 0


@pytest.mark.asyncio
async def test_pagination_limits_are_enforced(client: AsyncClient) -> None:
    assert (await client.get("/api/v1/leaderboards/global?limit=101")).status_code == 422
    assert (await client.get("/api/v1/leaderboards/global?limit=0")).status_code == 422
    assert (await client.get("/api/v1/leaderboards/global?offset=-5")).status_code == 422


@pytest.mark.asyncio
async def test_projection_cannot_be_mutated_by_the_frontend(
    client: AsyncClient, redis: fakeredis.FakeAsyncRedis
) -> None:
    """Redis keys are server-owned: the API exposes only read endpoints, and the projection
    changes exclusively via the event pipeline — nothing the client sends can write it.
    """
    before = await redis.zcard("leaderboard:global")
    await client.post(
        "/api/v1/leaderboards/global",
        json={"user_id": str(uuid.uuid4()), "score": 999},
    )
    assert await redis.zcard("leaderboard:global") == before
