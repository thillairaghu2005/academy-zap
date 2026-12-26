/** Support data boundary: the FastAPI routes in backend mode, the demo engine otherwise. */
import {
  createTicketFromApi,
  getTicketFromApi,
  listSupportAgentsFromApi,
  listTicketsFromApi,
  replyToTicketFromApi,
  updateTicketFromApi,
} from "@/lib/api/client";
import { AUTH_MODE } from "@/lib/config";
import { isAdminRole, type SessionUser } from "@/lib/contracts/session";
import type {
  CreateTicketInput,
  ReplyInput,
  SupportAgent,
  SupportTicket,
  TicketStatus,
} from "@/lib/contracts/support";
import * as demo from "./engines/support";

const backend = AUTH_MODE === "backend";

export type { ReplyInput };

export function listMyTickets(userId: string): Promise<SupportTicket[]> {
  return backend ? listTicketsFromApi(false) : demo.listMyTickets(userId);
}

export function listAdminTickets(actor: SessionUser): Promise<SupportTicket[]> {
  return backend ? listTicketsFromApi(true) : demo.listAdminTickets(actor);
}

export function listSupportAgents(actor: SessionUser): Promise<SupportAgent[]> {
  return backend ? listSupportAgentsFromApi() : demo.listSupportAgents(actor);
}

export function getTicket(ticketId: string, viewer: SessionUser): Promise<SupportTicket> {
  return backend
    ? getTicketFromApi(isAdminRole(viewer.role), ticketId)
    : demo.getTicket(ticketId, viewer);
}

export function createTicket(input: CreateTicketInput, user: SessionUser): Promise<SupportTicket> {
  return backend ? createTicketFromApi(input) : demo.createTicket(input, user);
}

export function replyToTicket(
  ticketId: string,
  input: ReplyInput,
  actor: SessionUser,
): Promise<SupportTicket> {
  return backend
    ? replyToTicketFromApi(isAdminRole(actor.role), ticketId, input)
    : demo.replyToTicket(ticketId, input, actor);
}

export function updateTicketStatus(
  ticketId: string,
  status: TicketStatus,
  actor: SessionUser,
): Promise<SupportTicket> {
  return backend
    ? updateTicketFromApi(ticketId, { status })
    : demo.updateTicketStatus(ticketId, status, actor);
}

export function assignTicket(
  ticketId: string,
  agentId: string | null,
  actor: SessionUser,
): Promise<SupportTicket> {
  return backend
    ? updateTicketFromApi(ticketId, { assignee_id: agentId })
    : demo.assignTicket(ticketId, agentId, actor);
}
