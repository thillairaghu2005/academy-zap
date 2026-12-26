"""Support tickets: `/support/*` for the signed-in user, `/admin/support/*` for admins."""

from fastapi import APIRouter, Depends
from sqlalchemy import select

from platform_core.contracts.support import (
    CreateTicketInput,
    ReplyInput,
    StaffReplyInput,
    SupportAgent,
    SupportTicket,
    TicketPatch,
)
from platform_core.core.deps import AdminUser, CurrentUser, DbSession
from platform_core.core.models.user import User
from platform_core.core.rate_limiting import CompatibleRateLimiter
from platform_core.core.rbac import ADMIN_ROLES
from platform_core.core.registry import register_subsystem
from platform_core.core.services.audit_log import AuditLogService
from support import service

router = APIRouter(tags=["support"])
_write_limit = Depends(CompatibleRateLimiter(times=10, seconds=60))


@router.get("/support/tickets", response_model=list[SupportTicket])
async def list_my_tickets(session: DbSession, user: CurrentUser) -> list[SupportTicket]:
    return await service.list_tickets(session, staff=False, owner=user.id)


@router.post(
    "/support/tickets", response_model=SupportTicket, status_code=201, dependencies=[_write_limit]
)
async def create_ticket(
    body: CreateTicketInput, session: DbSession, user: CurrentUser
) -> SupportTicket:
    ticket = await service.create(session, body, user.id)
    await session.commit()
    return await service.one(session, ticket, staff=False)


@router.get("/support/tickets/{ticket_id}", response_model=SupportTicket)
async def get_my_ticket(ticket_id: str, session: DbSession, user: CurrentUser) -> SupportTicket:
    ticket = await service.find(session, ticket_id, owner=user.id)
    return await service.one(session, ticket, staff=False)


@router.post(
    "/support/tickets/{ticket_id}/replies",
    response_model=SupportTicket,
    dependencies=[_write_limit],
)
async def reply_to_my_ticket(
    ticket_id: str, body: ReplyInput, session: DbSession, user: CurrentUser
) -> SupportTicket:
    ticket = await service.find(session, ticket_id, owner=user.id, for_update=True)
    service.reply(ticket, user.id, body.body, staff=False)
    await session.commit()
    return await service.one(session, ticket, staff=False)


@router.get("/admin/support/tickets", response_model=list[SupportTicket])
async def list_queue(session: DbSession, _admin: AdminUser) -> list[SupportTicket]:
    return await service.list_tickets(session, staff=True)


@router.get("/admin/support/agents", response_model=list[SupportAgent])
async def list_agents(session: DbSession, _admin: AdminUser) -> list[SupportAgent]:
    agents = await session.scalars(
        select(User)
        .where(User.role.in_(ADMIN_ROLES), User.is_active)
        .order_by(User.display_name, User.id)
    )
    return [SupportAgent(id=a.id, display_name=a.display_name) for a in agents]


@router.get("/admin/support/tickets/{ticket_id}", response_model=SupportTicket)
async def get_ticket(ticket_id: str, session: DbSession, _admin: AdminUser) -> SupportTicket:
    return await service.one(session, await service.find(session, ticket_id), staff=True)


@router.post("/admin/support/tickets/{ticket_id}/replies", response_model=SupportTicket)
async def staff_reply(
    ticket_id: str, body: StaffReplyInput, session: DbSession, admin: AdminUser
) -> SupportTicket:
    ticket = await service.find(session, ticket_id, for_update=True)
    service.reply(ticket, admin.id, body.body, staff=True, internal_note=body.internal_note)
    await AuditLogService(session).record(
        actor_user_id=admin.id,
        action="support.ticket.note" if body.internal_note else "support.ticket.reply",
        resource_type="ticket",
        resource_id=ticket_id,
    )
    return await service.one(session, ticket, staff=True)


@router.patch("/admin/support/tickets/{ticket_id}", response_model=SupportTicket)
async def update_ticket(
    ticket_id: str, body: TicketPatch, session: DbSession, admin: AdminUser
) -> SupportTicket:
    ticket = await service.find(session, ticket_id, for_update=True)
    if body.status is not None:
        service.set_status(ticket, body.status)
    if "assignee_id" in body.model_fields_set:
        await service.assign(session, ticket, body.assignee_id)
    await AuditLogService(session).record(
        actor_user_id=admin.id,
        action="support.ticket.update",
        resource_type="ticket",
        resource_id=ticket_id,
        context=body.model_dump(mode="json", exclude_unset=True),
    )
    return await service.one(session, ticket, staff=True)


register_subsystem("support", router)
