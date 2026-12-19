/**
 * @fileoverview API client helper for the society member directory.
 * Wraps `/memberships/directory` with optional search, role, or block filter params.
 */

import api from "./api";

/** Fetches the active society's resident/member directory entries. */
export const getSocietyDirectory = (params) => api.get("/memberships/directory", { params });

/**
 * Extracts a displayable error message from the backend `{ error: { message } }`
 * response envelope, returning `fallback` when missing.
 */
export function extractApiError(error, fallback) {
  return error?.response?.data?.error?.message || fallback;
}
