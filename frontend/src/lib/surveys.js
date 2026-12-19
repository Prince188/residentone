/**
 * @fileoverview API client and display helpers for society feedback surveys.
 * Provides CRUD, response submission, and early-close endpoints along with
 * API error extraction and deadline formatting for survey cards and forms.
 */

import api from "./api";

/** Fetches all surveys visible in the active society. */
export const getSurveys = () => api.get("/surveys");

/** Fetches a single survey definition (and aggregated results, if authorized). */
export const getSurvey = (id) => api.get(`/surveys/${id}`);

/** Creates a new society survey. */
export const createSurvey = (payload) => api.post("/surveys", payload);

/**
 * Submits the current user's responses for a survey.
 * @param {string} id - Survey identifier.
 * @param {Array|Object} answers - Completed answer payload.
 */
export const submitSurvey = (id, answers) => api.post(`/surveys/${id}/submit`, { answers });

/** Updates an existing survey's metadata or questions. */
export const updateSurvey = (id, payload) => api.patch(`/surveys/${id}`, payload);

/** Closes an active survey early so no further responses are accepted. */
export const closeSurvey = (id) => api.post(`/surveys/${id}/close`);

/** Permanently deletes a survey by ID. */
export const deleteSurvey = (id) => api.delete(`/surveys/${id}`);

/**
 * Extracts a user-friendly message from a survey API error response,
 * checking nested `error.message` and top-level `message` before `fallback`.
 */
export function extractApiError(error, fallback) {
  return error?.response?.data?.error?.message || error?.response?.data?.message || fallback;
}

/**
 * Formats a survey deadline into `"Closed"`, an `en-IN` day/month date when
 * at least 24 hours remain, or an hourly countdown within the final day.
 */
export function formatEndDate(date) {
  if (!date) return "";
  const d = new Date(date);
  const now = new Date();
  if (d <= now) return "Closed";
  const diff = d - now;
  const days = Math.floor(diff / (1000*60*60*24));
  if (days > 0) return `Closes ${d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`;
  const hrs = Math.floor(diff / (1000*60*60));
  return `Closes in ${hrs} hr${hrs!==1?"s":""}`;
}
