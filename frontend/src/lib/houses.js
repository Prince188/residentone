/**
 * @fileoverview API client helpers for society houses/units, owner assignment,
 * shareable onboarding invite links, and bulk unit generation under `/units`.
 */

import api from "./api";

/** Fetches unit summary cards for the active society (supports Axios config like `params`/`signal`). */
export const getHouseCards = (config = {}) => api.get("/units", config);

/** Fetches full details for a single unit/house by ID. */
export const getHouse = (unitId) => api.get(`/units/${unitId}`);

/** Searches existing user accounts matching query string `q` for owner assignment. */
export const searchUsersByQuery = (q) =>
  api.get("/units/search-users", { params: { q } });

/** Assigns an owner/resident account to the specified unit. */
export const assignOwnerToHouse = (unitId, payload) =>
  api.post(`/units/${unitId}/assign-owner`, payload);

/** Unassigns the current owner from a unit, sending an empty object if no payload is given. */
export const unassignOwnerFromHouse = (unitId, payload) =>
  api.post(`/units/${unitId}/unassign-owner`, payload || {});

/** Generates a tokenized invite link allowing an owner/resident to claim a unit. */
export const createHouseInviteLink = (unitId, data) =>
  api.post(`/units/${unitId}/invite-link`, data);

/** Fetches public preview details for a unit invite token prior to acceptance. */
export const getHouseInvitePreview = (token) => api.get(`/units/invite/${token}`);

/** Submits owner/resident onboarding details to accept a unit invite token. */
export const submitHouseInvite = (token, payload) =>
  api.post(`/units/invite/${token}`, payload);

/** Bulk-creates units across blocks/floors according to the supplied range specification. */
export const bulkGenerateUnits = (payload) => api.post("/units/bulk-generate", payload);

/** Updates mutable fields on an existing unit by ID. */
export const updateUnit = (unitId, payload) => api.patch(`/units/${unitId}`, payload);

/** Deletes a unit by ID. */
export const deleteUnit = (unitId) => api.delete(`/units/${unitId}`);

/**
 * Extracts a displayable error message from the backend `{ error: { message } }`
 * response envelope, returning `fallback` otherwise.
 */
export function extractApiError(error, fallback) {
  return error?.response?.data?.error?.message || fallback;
}
