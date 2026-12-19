/**
 * @fileoverview API client helpers for society calendar events under `/events`.
 * Unlike modules that return raw Axios responses, these helpers unwrap
 * `res.data?.data ?? res.data` directly for callers.
 */

import api from "./api";

/**
 * Fetches society events matching optional query params.
 * Treats HTTP 404 as an empty list so callers don't crash when the events endpoint
 * is unavailable or unpopulated; rethrows all other errors.
 */
export async function getEvents(params = {}) {
  try {
    const res = await api.get("/events", { params });
    return res.data?.data ?? res.data ?? [];
  } catch (err) {
    if (err?.response?.status === 404) {
      return [];
    }
    throw err;
  }
}

/** Creates a new society event and returns the unwrapped response body. */
export async function createEvent(payload) {
  const res = await api.post("/events", payload);
  return res.data?.data ?? res.data;
}

/** Fetches a single event by ID and returns the unwrapped response body. */
export async function getEvent(id) {
  const res = await api.get(`/events/${id}`);
  return res.data?.data ?? res.data;
}

/** Replaces/updates an event by ID via PUT and returns the unwrapped response body. */
export async function updateEvent(id, payload) {
  const res = await api.put(`/events/${id}`, payload);
  return res.data?.data ?? res.data;
}

/** Deletes an event by ID and returns the unwrapped response body. */
export async function deleteEvent(id) {
  const res = await api.delete(`/events/${id}`);
  return res.data?.data ?? res.data;
}
