/**
 * @fileoverview API client and formatting helpers for society notices.
 * Provides CRUD operations for notice board announcements along with
 * relative timestamp formatting and API error extraction used by
 * notice list, detail, and creation screens.
 */

import api from "./api";

/**
 * Fetches society notices from the backend.
 * @param {number} [limit] - Optional max number of notices to return.
 */
export const getNotices = (limit) =>
  api.get("/notices", { params: limit ? { limit } : {} });

/**
 * Creates a new society notice.
 * @param {Object} payload - Notice fields (title, content, audience, etc.).
 */
export const createNotice = (payload) => api.post("/notices", payload);

/**
 * Updates an existing notice by ID.
 * @param {string} id - Notice identifier.
 * @param {Object} payload - Partial notice fields to patch.
 */
export const updateNotice = (id, payload) => api.patch(`/notices/${id}`, payload);

/**
 * Deletes a notice by ID.
 * @param {string} id - Notice identifier.
 */
export const deleteNotice = (id) => api.delete(`/notices/${id}`);

/**
 * Pulls a user-facing error message from an API error response.
 * Checks only `response.data.error.message` before returning `fallback`.
 */
export function extractApiError(error, fallback) {
  return error?.response?.data?.error?.message || fallback;
}

/**
 * Formats a date as a compact relative timestamp (e.g., "5 min ago"),
 * falling back to an `en-IN` calendar date once older than 7 days.
 * Returns an empty string when `date` is falsy; future dates render as "just now".
 */
export function timeAgo(date) {
  if (!date) return "";
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days > 1 ? "s" : ""} ago`;
  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
