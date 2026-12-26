"""Ticket workflow. Same rules as the demo service (`lib/fixtures/services/engines/support.ts`).

`staff` decides what is visible: without it a caller reaches only their own tickets and never an
internal note.
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from platform_core.contracts.support import CreateTicketInput, SupportTicket, TicketMessage
from platform_core.core.exceptions import ConflictError, ResourceNotFound
from platform_core.core.rbac import ADMIN_ROLES, Role
from platform_core.core.repositories.user import UserRepository
from support.models import Message, Ticket

# Mirrors TICKET_TRANSITIONS in lib/contracts/support.ts.
TRANSITIONS: dict[str, set[str]] = {
    "open": {"pending", "resolved", "closed"},
    "pending": {"open", "resolved", "closed"},
    "resolved": {"open", "closed"},
    "closed": {"open"},
}
# ponytail: no paging; page the queue when it passes a few hundred tickets.
LIST_LIMIT = 500


async def read(
    session: AsyncSession, tickets: list[Ticket], *, staff: bool
) -> list[SupportTicket]:
    ids = {t.created_by for t in tickets} | {t.assignee_id for t in tickets if t.assignee_id}
    ids |= {m.author_id for t in tickets for m in t.messages}
    names = {u.id: u.display_name for u in await UserRepository(session).get_by_ids(ids)}
    return [
        SupportTicket(
            id=f"tkt-{t.number}",
            subject=t.subject,
            category=t.category,
            priority=t.priority,
            status=t.status,
            created_by=t.created_by,
            created_by_name=names.get(t.created_by, "Deleted user"),
            assignee_id=t.assignee_id,
            assignee_name=names.get(t.assignee_id) if t.assignee_id else None,
            messages=[
                TicketMessage(
                    id=m.id,
                    author_id=m.author_id,
                    author_name=names.get(m.author_id, "Deleted user"),
                    author_role=m.author_role,
                    body=m.body,
                    internal_note=m.internal_note,
                    created_at=m.created_at,
                )
                for m in t.messages
                if staff or not m.internal_note
            ],
            created_at=t.created_at,
            updated_at=t.updated_at,
        )
        for t in tickets
    ]


async def one(session: AsyncSession, ticket: Ticket, *, staff: bool) -> SupportTicket:
    return (await read(session, [ticket], staff=staff))[0]


async def list_tickets(
    session: AsyncSession, *, staff: bool, owner: uuid.UUID | None = None
) -> list[SupportTicket]:
    query = select(Ticket).order_by(Ticket.updated_at.desc(), Ticket.number).limit(LIST_LIMIT)
    if owner is not None:
        query = query.where(Ticket.created_by == owner)
    return await read(session, list(await session.scalars(query)), staff=staff)


async def find(
    session: AsyncSession,
    ticket_id: str,
    *,
    owner: uuid.UUID | None = None,
    for_update: bool = False,
) -> Ticket:
    """404 for someone else's ticket too, so ids cannot be probed."""
    digits = ticket_id.removeprefix("tkt-")
    ticket = None
    if digits != ticket_id and digits.isascii() and digits.isdigit() and len(digits) < 10:
        ticket = await session.get(Ticket, int(digits), with_for_update=for_update)
    if ticket is None or (owner is not None and ticket.created_by != owner):
        raise ResourceNotFound("Ticket not found.")
    return ticket


async def create(session: AsyncSession, data: CreateTicketInput, user_id: uuid.UUID) -> Ticket:
    ticket = Ticket(
        subject=data.subject,
        category=data.category,
        priority=data.priority,
        created_by=user_id,
        messages=[Message(author_id=user_id, author_role="learner", body=data.body)],
    )
    session.add(ticket)
    await session.flush()
    return ticket


def reply(
    ticket: Ticket, author_id: uuid.UUID, body: str, *, staff: bool, internal_note: bool = False
) -> None:
    """The caller commits. Internal notes never move the status or bump `updated_at`."""
    if not internal_note:
        if ticket.status == "closed":
            raise ConflictError("This ticket is closed. Reopen it before replying.")
        if staff and ticket.status == "open":
            ticket.status = "pending"
        elif not staff:
            ticket.status = "open"
        ticket.updated_at = datetime.now(UTC)
    ticket.messages.append(
        Message(
            author_id=author_id,
            author_role="agent" if staff else "learner",
            body=body,
            internal_note=internal_note,
        )
    )


def set_status(ticket: Ticket, status: str) -> None:
    if status not in TRANSITIONS[ticket.status]:
        raise ConflictError(f"Cannot move a {ticket.status} ticket to {status}.")
    ticket.status = status
    ticket.updated_at = datetime.now(UTC)


async def assign(session: AsyncSession, ticket: Ticket, agent_id: uuid.UUID | None) -> None:
    if agent_id is not None:
        agent = await UserRepository(session).get_by_id(agent_id)
        if agent is None or not agent.is_active or Role(agent.role) not in ADMIN_ROLES:
            raise ResourceNotFound("No support agent with this id.")
    ticket.assignee_id = agent_id
    ticket.updated_at = datetime.now(UTC)
