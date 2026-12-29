"""Export and deletion of everything a user owns, across subsystems.

Both walk `Base.metadata` rather than importing each subsystem's models, so a new table with a
`user_id` column is exported without a change here.
"""

import uuid
from typing import Any

from sqlalchemy import ColumnElement, Table, delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from content.services import media
from platform_core.core.constants import LEADERBOARD_KEY_PREFIX
from platform_core.core.db.base import Base
from platform_core.core.models.user import User
from platform_core.core.redis import AsyncRedis
from platform_core.core.services.audit_log import AuditLogService

# Secrets, internal staff records and derived data: never exported.
NOT_EXPORTED = {"password_set_token", "user_tag", "staff_note", "progress_context_snapshot"}
# Staff-only columns, and judge output that can echo the hidden test cases.
HIDDEN_COLUMNS: dict[str, set[str]] = {
    "internship_application": {"rating", "group_name", "notes"},
    "internship_submission": {"reviewer_id"},
    "internship_evaluation": {"author_id"},
    "submission": {"cases", "stdout", "stderr", "compile_output", "error"},
}
# Personal rows removed on deletion. Everything else (ledger, audit, orders, submissions,
# certificates) stays, pointing at the anonymised user.
PURGED = (
    "oauth_account",
    "password_set_token",
    "user_tag",
    "staff_note",
    "account_profile",
    "learning_path_start",
    # Takes the public profile (`/u/{handle}`) with it.
    "practice_profile",
    # Opinions go. Q&A posts stay (others replied to them), shown as "Deleted user".
    "course_review",
    "lesson_vote",
)


def _table(name: str) -> Table:
    return Base.metadata.tables[name]


async def _rows(
    session: AsyncSession, table: Table, where: ColumnElement[bool]
) -> list[dict[str, Any]]:
    hidden = HIDDEN_COLUMNS.get(table.name, set())
    columns = [c for c in table.columns if c.name not in hidden]
    result = await session.execute(select(*columns).where(where))
    return [dict(row) for row in result.mappings()]


async def export(session: AsyncSession, user: User) -> dict[str, Any]:
    data: dict[str, Any] = {
        "account": {
            "id": user.id,
            "email": user.email,
            "display_name": user.display_name,
            "email_verified": user.email_verified,
            "role": user.role,
            "created_at": user.created_at,
            "last_active_at": user.last_active_at,
        }
    }
    for table in Base.metadata.sorted_tables:
        if "user_id" in table.c and table.name not in NOT_EXPORTED:
            data[table.name] = await _rows(session, table, table.c.user_id == user.id)

    # Rows that reach the user through another table or another column name.
    ticket, message = _table("support_ticket"), _table("support_message")
    data["support_ticket"] = await _rows(session, ticket, ticket.c.created_by == user.id)
    mine = select(ticket.c.number).where(ticket.c.created_by == user.id)
    data["support_message"] = await _rows(
        session, message, message.c.ticket_number.in_(mine) & ~message.c.internal_note
    )
    application = _table("internship_application")
    applications = select(application.c.id).where(application.c.user_id == user.id)
    for name in ("internship_task", "internship_checkin", "internship_evaluation"):
        table = _table(name)
        data[name] = await _rows(session, table, table.c.application_id.in_(applications))
    task, submission = _table("internship_task"), _table("internship_submission")
    tasks = select(task.c.id).where(task.c.application_id.in_(applications))
    data["internship_submission"] = await _rows(
        session, submission, submission.c.task_id.in_(tasks)
    )
    order, invoice = _table("order"), _table("invoice")
    orders = select(order.c.order_id).where(order.c.user_id == user.id)
    data["invoice"] = await _rows(session, invoice, invoice.c.order_id.in_(orders))
    return data


def _learner_tables() -> list[Table]:
    """Saved items, notes and the like are the learner's own and are deleted outright."""
    return [
        mapper.local_table
        for mapper in Base.registry.mappers
        if mapper.class_.__module__ == "learner.models"
        and isinstance(mapper.local_table, Table)
        and "user_id" in mapper.local_table.c
    ]


async def anonymise(session: AsyncSession, redis: AsyncRedis, user: User) -> None:
    """Commits. The user row stays so that ledger, audit and order rows still resolve."""
    user_id: uuid.UUID = user.id
    profile = _table("practice_profile")
    photo = await session.scalar(select(profile.c.photo_key).where(profile.c.user_id == user_id))
    for table in [*(_table(name) for name in PURGED), *_learner_tables()]:
        await session.execute(delete(table).where(table.c.user_id == user_id))
    application = _table("internship_application")
    await session.execute(
        update(application).where(application.c.user_id == user_id).values(links=[], note="")
    )
    user.email = f"deleted-{user_id.hex}@deleted.invalid"
    user.display_name = "Deleted user"
    user.hashed_password = None
    user.email_verified = False
    user.is_active = False
    user.last_active_at = None
    user.token_version += 1
    await AuditLogService(session).record(
        actor_user_id=user_id,
        action="account.delete",
        resource_type="user",
        resource_id=str(user_id),
    )
    await session.commit()
    if photo:
        await media.delete_object(photo)
    # The public board caches display names.
    await redis.zrem(f"{LEADERBOARD_KEY_PREFIX}global", str(user_id))
    await redis.hdel(f"{LEADERBOARD_KEY_PREFIX}global:meta", str(user_id))
