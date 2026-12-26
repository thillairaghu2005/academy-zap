/**
 * Admin customer data boundary: the FastAPI routes in backend mode, the demo engine otherwise.
 * `actor` is only used by the demo; the backend takes identity from the token.
 */
import {
  listCustomersFromApi,
  getCustomerFromApi,
  addStaffNoteFromApi,
  grantAccessFromApi,
  revokeAccessFromApi,
  listUserTagsFromApi,
  bulkTagUsersFromApi,
  bulkEnrolUsersFromApi,
  exportUsersCsvFromApi,
  importUsersFromApi,
  createPasswordLinkFromApi,
  setPasswordFromApi,
  listSegmentsFromApi,
  createSegmentFromApi,
  deleteSegmentFromApi,
} from "@/lib/api/client";
import { AUTH_MODE } from "@/lib/config";
import type {
  BulkResult,
  CustomerPage,
  CustomerRecord,
  EntitlementGrant,
  ImportInput,
  ImportResult,
  PasswordLink,
  Segment,
  StaffNote,
  UserFilters,
  UserListQuery,
} from "@/lib/contracts/customers";
import type { SessionUser } from "@/lib/contracts/session";
import * as demo from "./engines/customers";

const backend = AUTH_MODE === "backend";

export function listCustomers(query: UserListQuery, actor: SessionUser): Promise<CustomerPage> {
  return backend ? listCustomersFromApi(query) : demo.listCustomers(query, actor);
}

export function getCustomer(userId: string, actor: SessionUser): Promise<CustomerRecord> {
  return backend ? getCustomerFromApi(userId) : demo.getCustomer(userId, actor);
}

export function addStaffNote(userId: string, body: string, actor: SessionUser): Promise<StaffNote> {
  return backend ? addStaffNoteFromApi(userId, body) : demo.addStaffNote(userId, body, actor);
}

export function grantAccess(userId: string, grant: EntitlementGrant, actor: SessionUser): Promise<void> {
  return backend ? grantAccessFromApi(userId, grant) : demo.grantAccess(userId, grant, actor);
}

export function revokeAccess(userId: string, productId: string, actor: SessionUser): Promise<void> {
  return backend ? revokeAccessFromApi(userId, productId) : demo.revokeAccess(userId, productId, actor);
}

export function listUserTags(actor: SessionUser): Promise<string[]> {
  return backend ? listUserTagsFromApi() : demo.listUserTags(actor);
}

export function bulkTagUsers(input: { user_ids: string[]; add?: string[]; remove?: string[] }, actor: SessionUser): Promise<BulkResult> {
  return backend ? bulkTagUsersFromApi(input) : demo.bulkTagUsers(input, actor);
}

export function bulkEnrolUsers(input: { user_ids: string[]; course_id: string }, actor: SessionUser): Promise<BulkResult> {
  return backend ? bulkEnrolUsersFromApi(input) : demo.bulkEnrolUsers(input, actor);
}

export function exportUsersCsv(filters: UserFilters, actor: SessionUser): Promise<string> {
  return backend ? exportUsersCsvFromApi(filters) : demo.exportUsersCsv(filters, actor);
}

export function importUsers(input: ImportInput, actor: SessionUser): Promise<ImportResult> {
  return backend ? importUsersFromApi(input) : demo.importUsers(input, actor);
}

export function createPasswordLink(userId: string, actor: SessionUser): Promise<PasswordLink> {
  return backend ? createPasswordLinkFromApi(userId) : demo.createPasswordLink(userId, actor);
}

export function setPassword(token: string, password: string): Promise<void> {
  return backend ? setPasswordFromApi(token, password) : demo.setPassword(token, password);
}

export function listSegments(actor: SessionUser): Promise<Segment[]> {
  return backend ? listSegmentsFromApi() : demo.listSegments(actor);
}

export function createSegment(name: string, filters: UserFilters, actor: SessionUser): Promise<Segment> {
  return backend ? createSegmentFromApi(name, filters) : demo.createSegment(name, filters, actor);
}

export function deleteSegment(segmentId: string, actor: SessionUser): Promise<void> {
  return backend ? deleteSegmentFromApi(segmentId) : demo.deleteSegment(segmentId, actor);
}
