/**
 * @fileoverview API client helpers, response normalizers, and formatting utilities for
 * voluntary society donations under `/donations`.
 */

import api from "./api";

/**
 * Extracts a human-readable error message from nested API error envelopes,
 * `error.message`, or finally the provided `fallback`.
 */
export function extractApiError(error, fallback = "Operation failed") {
  return (
    error?.response?.data?.error?.message ||
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

/**
 * Normalizes varying backend list response envelopes (`data.data`, `data.items`,
 * `data.donations`, or direct arrays) into a plain array so callers can render safely.
 */
export function extractDonationList(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.data?.data)) return raw.data.data;
  if (Array.isArray(raw.data?.items)) return raw.data.items;
  if (Array.isArray(raw.data?.donations)) return raw.data.donations;
  if (Array.isArray(raw.data)) return raw.data;
  if (Array.isArray(raw.items)) return raw.items;
  if (Array.isArray(raw.donations)) return raw.donations;
  return [];
}

/**
 * Fetches all society donations with optional filter/pagination params.
 * Replaces `res.data` with the normalized donation array and exposes `pagination` at top level.
 */
export const getDonations = async (params = {}) => {
  const res = await api.get("/donations", { params });
  return {
    ...res,
    data: extractDonationList(res?.data),
    pagination: res?.data?.pagination,
  };
};

/**
 * Fetches donations belonging to the currently signed-in resident.
 * Replaces `res.data` with the normalized donation array and exposes `pagination` at top level.
 */
export const getMyDonations = async (params = {}) => {
  const res = await api.get("/donations/my", { params });
  return {
    ...res,
    data: extractDonationList(res?.data),
    pagination: res?.data?.pagination,
  };
};

/** Records a new donation entry. */
export const createDonation = (payload) => api.post("/donations", payload);

/** Cancels/voids a recorded donation with an optional cancellation `reason`. */
export const cancelDonation = (id, reason) => api.post(`/donations/${id}/cancel`, { reason });

/** Fetches structured receipt data for a donation by ID. */
export const getDonationReceipt = (id) => api.get(`/donations/${id}/receipt`);

/** Downloads filtered donations as a binary Excel blob. */
export const exportDonationsExcel = (params = {}) =>
  api.get("/donations/export", { responseType: "blob", params });

/** Formats a numeric rupee amount with Indian digit grouping (e.g., `₹5,000`). */
export function formatAmount(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`;
}

/** Formats a date value as `en-IN` short date, returning `"—"` if empty or invalid. */
export function formatDate(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

/** Preset donation purpose options shown in donation recording and filter forms. */
export const DONATION_PURPOSES = [
  { id: "ganesh_utsav", label: "Ganesh Utsav" },
  { id: "navratri", label: "Navratri" },
  { id: "diwali", label: "Diwali Celebration" },
  { id: "temple_maintenance", label: "Temple Maintenance" },
  { id: "security_fund", label: "Guard Welfare Fund" },
  { id: "charity", label: "Charity & Relief" },
  { id: "others", label: "General Donation" },
];
