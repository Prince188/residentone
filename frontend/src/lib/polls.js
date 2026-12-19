/**
 * @fileoverview API client and display helpers for society polls and voting.
 * Provides CRUD, voting, and closing endpoints alongside error extraction
 * and countdown formatting for poll cards and detail views.
 */

import api from "./api";

/** Fetches all polls visible in the active society. */
export const getPolls = () => api.get("/polls");

/** Fetches a single poll and its option tallies by ID. */
export const getPoll = (id) => api.get(`/polls/${id}`);

/** Creates a new society poll. */
export const createPoll = (payload) => api.post("/polls", payload);

/**
 * Casts the current user's vote for the given option index on a poll.
 * @param {string} id - Poll identifier.
 * @param {number} selectedOptionIndex - Zero-based index of the chosen option.
 */
export const votePoll = (id, selectedOptionIndex) => api.post(`/polls/${id}/vote`, { selectedOptionIndex });

/** Updates an existing poll's details or settings. */
export const updatePoll = (id, payload) => api.patch(`/polls/${id}`, payload);

/** Closes an active poll early so no further votes are accepted. */
export const closePoll = (id) => api.post(`/polls/${id}/close`);

/** Permanently deletes a poll by ID. */
export const deletePoll = (id) => api.delete(`/polls/${id}`);

/**
 * Extracts a user-friendly error message from an API error response,
 * checking nested `error.message` and top-level `message` before `fallback`.
 */
export function extractApiError(error, fallback) {
  return error?.response?.data?.error?.message || error?.response?.data?.message || fallback;
}

/**
 * Formats a poll deadline into a countdown string (minutes/hours remaining when
 * under 24 hours, `"Closed"` once expired, or an `en-IN` date/time otherwise).
 */
export function formatPollEndDate(date) {
  if (!date) return "";
  const d = new Date(date);
  const now = new Date();
  const diff = d - now;
  if (diff <= 0) return "Closed";
  const hours = Math.floor(diff / (1000 * 60 * 60));
  if (hours < 24) {
    if (hours < 1) {
      const mins = Math.floor(diff / (1000 * 60));
      return `Closes in ${mins} min`;
    }
    return `Closes in ${hours} hr${hours > 1 ? "s" : ""}`;
  }
  return `Closes ${d.toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`;
}
