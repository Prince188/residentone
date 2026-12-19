/**
 * @fileoverview API client helpers for managing household family member records
 * associated with a resident's unit under `/family-members`.
 */

import api from "./api";

/** Fetches family members matching optional query params (e.g., `unitId`). */
export const getFamilyMembers = (params) => api.get("/family-members", { params });

/** Adds a new family member entry to a unit. */
export const addFamilyMember = (payload) => api.post("/family-members", payload);

/** Updates mutable details on an existing family member record by ID. */
export const updateFamilyMember = (id, payload) => api.patch(`/family-members/${id}`, payload);

/** Removes a family member record by ID. */
export const removeFamilyMember = (id) => api.delete(`/family-members/${id}`);

/**
 * Extracts a displayable error message from the backend `{ error: { message } }`
 * response envelope, falling back to `fallback`.
 */
export function extractApiError(e, fallback) {
  return e?.response?.data?.error?.message || fallback;
}
