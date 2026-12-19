/**
 * @fileoverview API helpers and route-to-feature mapping for dashboard unread badges.
 * Lets navigation chrome fetch pending badge counts and clear them when users visit
 * complaints, polls, or surveys routes.
 */

import api from "./api";

/** Fetches unread badge counts per feature for the active society and user. */
export const getBadges = () => api.get("/dashboard/badges");

/** Marks a single dashboard feature's unread badge as seen. */
export const markSeen = (feature) => api.post("/dashboard/badges/seen", { feature });

/** Marks multiple dashboard features' unread badges as seen in one request. */
export const markSeenBulk = (features) => api.post("/dashboard/badges/seen", { features });

/** Clears all unread dashboard feature badges for the current user. */
export const markAllSeen = () => api.post("/dashboard/badges/seen-all");

/** Maps frontend route paths to the backend feature key passed to `markSeen`. */
export const PATH_TO_FEATURE = {
  "/complaints": "complaints",
  "/complaints/new": "complaints",
  "/polls": "polls",
  "/polls/new": "polls",
  "/polls/history": "polls",
  "/surveys": "surveys",
  "/surveys/new": "surveys",
};

/**
 * Extracts a displayable message from the backend `{ error: { message } }` shape,
 * falling back to `fallback` when unavailable.
 */
export function extractApiError(error, fallback) {
  return error?.response?.data?.error?.message || fallback;
}
