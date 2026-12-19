/**
 * @fileoverview API client helpers, formatting utilities, and UI lookup tables for
 * one-off society collections (festivals, repairs, events, welfare drives, etc.).
 * Shared across admin collection management pages and resident contribution views.
 */

import api from "./api";

/** Ordered option list for collection category selectors and filters. */
export const COLLECTION_CATEGORIES = [
  { value: "festival", label: "Festival", icon: "celebration" },
  { value: "event", label: "Event", icon: "event" },
  { value: "celebration", label: "Celebration", icon: "cake" },
  { value: "repair", label: "Repair", icon: "build" },
  { value: "welfare", label: "Welfare", icon: "handshake" },
  { value: "donation", label: "Donation", icon: "volunteer_activism" },
  { value: "other", label: "Other", icon: "payments" },
];

/** Fetches all collections for the active society. */
export const getCollections = () => api.get("/collections");

/** Fetches a single collection's details and summary stats by ID. */
export const getCollection = (id) => api.get(`/collections/${id}`);

/** Creates a new society collection campaign. */
export const createCollection = (payload) => api.post("/collections", payload);

/** Updates mutable fields on an existing collection. */
export const updateCollection = (id, payload) => api.patch(`/collections/${id}`, payload);

/** Marks a collection as closed so no further payments are expected. */
export const closeCollection = (id) => api.post(`/collections/${id}/close`);

/** Permanently deletes a collection campaign by ID. */
export const deleteCollection = (id) => api.delete(`/collections/${id}`);

/** Fetches per-unit payment rows for a collection with optional filter/search params. */
export const getCollectionUnits = (id, params = {}) => api.get(`/collections/${id}/units`, { params });

/** Fetches detailed payment status and history for one unit in a collection. */
export const getCollectionUnitDetail = (collectionId, unitId) => api.get(`/collections/${collectionId}/units/${unitId}`);

/** Records a manual/offline payment for a specific unit in a collection. */
export const recordCollectionPayment = (collectionId, unitId, payload) => api.post(`/collections/${collectionId}/units/${unitId}/pay`, payload);

/** Reverses/removes a recorded collection payment for a specific unit. */
export const removeCollectionPayment = (collectionId, unitId) => api.post(`/collections/${collectionId}/units/${unitId}/unpay`);

/** Creates a Razorpay order for paying a unit's share in a collection online. */
export const createRazorpayOrder = (collectionId, unitId) => api.post(`/collections/${collectionId}/units/${unitId}/create-order`);

/** Verifies a completed Razorpay payment payload and marks the unit paid. */
export const verifyRazorpayPayment = (collectionId, unitId, payload) => api.post(`/collections/${collectionId}/units/${unitId}/verify`, payload);

/** Downloads a collection's unit payment report as a binary Excel blob. */
export const exportCollectionExcel = (id, params) => api.get(`/collections/${id}/export`, { responseType: "blob", params });

/** Fetches structured receipt data for a unit's paid collection entry. */
export const getCollectionReceipt = (collectionId, unitId) => api.get(`/collections/${collectionId}/units/${unitId}/receipt`);

/**
 * Extracts a displayable error message from `{ error: { message } }` or `{ message }`
 * API error responses, returning `fallback` otherwise.
 */
export function extractApiError(error, fallback) {
  return error?.response?.data?.error?.message || error?.response?.data?.message || fallback;
}

/** Formats a numeric rupee amount using Indian locale digit grouping (e.g., `₹1,500`). */
export function formatAmount(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`;
}

/** Formats a date value as `en-IN` short date (e.g., "12 Apr 2026"), or `"—"` when empty. */
export function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Tailwind badge styling and Material icon mappings keyed by collection category slug. */
export const CATEGORY_UI = {
  festival: { label: "Festival", pill: "bg-pink-100 text-pink-800", icon: "celebration" },
  event: { label: "Event", pill: "bg-violet-100 text-violet-800", icon: "event" },
  celebration: { label: "Celebration", pill: "bg-amber-100 text-amber-800", icon: "cake" },
  repair: { label: "Repair", pill: "bg-slate-100 text-slate-700", icon: "build" },
  welfare: { label: "Welfare", pill: "bg-teal-100 text-teal-800", icon: "handshake" },
  donation: { label: "Donation", pill: "bg-emerald-100 text-emerald-800", icon: "volunteer_activism" },
  other: { label: "Other", pill: "bg-zinc-100 text-zinc-700", icon: "payments" },
};

/**
 * Card, pill, accent stripe, and icon styles for both campaign statuses
 * (`active`, `closed`) and per-unit payment statuses (`pending`, `overdue`, `paid`, `late_paid`).
 */
export const STATUS_UI = {
  active: { label: "Active", card: "border-outline-variant bg-surface-container-lowest", pill: "bg-emerald-100 text-emerald-800", stripe: "bg-emerald-500", iconBox: "bg-emerald-100 text-emerald-700", icon: "schedule" },
  closed: { label: "Closed", card: "border-outline-variant bg-surface-container-lowest", pill: "bg-zinc-100 text-zinc-700", stripe: "bg-zinc-400", iconBox: "bg-zinc-100 text-zinc-700", icon: "task_alt" },
  pending: { label: "Pending", card: "border-amber-200 bg-amber-50", pill: "bg-amber-100 text-amber-800", stripe: "bg-amber-500", iconBox: "bg-amber-100 text-amber-700", icon: "schedule" },
  overdue: { label: "Overdue", card: "border-red-200 bg-red-50", pill: "bg-red-100 text-red-800", stripe: "bg-red-500", iconBox: "bg-red-100 text-red-700", icon: "error" },
  paid: { label: "Paid", card: "border-emerald-200 bg-emerald-50", pill: "bg-emerald-100 text-emerald-800", stripe: "bg-emerald-500", iconBox: "bg-emerald-100 text-emerald-700", icon: "check_circle" },
  late_paid: { label: "Late Paid", card: "border-violet-200 bg-violet-50", pill: "bg-violet-100 text-violet-800", stripe: "bg-violet-500", iconBox: "bg-violet-100 text-violet-700", icon: "history_toggle_off" },
};
