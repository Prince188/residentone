/**
 * @fileoverview API helpers for managing society staff and security guards.
 * Supports phone-based existing-user lookup before onboarding, listing staff,
 * creating/updating staff profiles, and removing staff memberships.
 */

import api from "./api";

/**
 * Looks up an existing platform user by phone number (URL-encoded) so admins
 * can link them as staff without creating a duplicate account.
 */
export async function lookupUserByPhone(phone) {
  return api.get(`/staff/lookup-user?phone=${encodeURIComponent(phone)}`);
}

/** Fetches all staff and guard members for the active society. */
export async function getStaffList() {
  return api.get("/staff");
}

/** Adds a new staff member or security guard to the active society. */
export async function addStaffMember(data) {
  return api.post("/staff", data);
}

/** Updates an existing staff member's details, role, or shift fields. */
export async function updateStaffMember(id, data) {
  return api.patch(`/staff/${id}`, data);
}

/** Removes a staff member from the active society by ID. */
export async function removeStaffMember(id) {
  return api.delete(`/staff/${id}`);
}
