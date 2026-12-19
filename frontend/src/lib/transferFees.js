/**
 * @fileoverview API helpers and formatters for flat ownership transfer fees.
 * Normalizes inconsistent backend response envelopes into plain arrays,
 * supports creating, cancelling, receipt-fetching, and Excel exports,
 * and formats currency/dates using `en-IN` conventions.
 */

import api from "./api";

/**
 * Extracts a readable message from an API or generic Error object,
 * falling back to `fallback` when none is present.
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
 * Normalizes transfer-fee list responses across legacy and nested API shapes
 * (raw array, `data.data`, `data.transferFees`, `data`, or `transferFees`).
 * Returns an empty array if no list shape matches.
 */
export function extractTransferFeeList(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.data?.data)) return raw.data.data;
  if (Array.isArray(raw.data?.transferFees)) return raw.data.transferFees;
  if (Array.isArray(raw.data)) return raw.data;
  if (Array.isArray(raw.transferFees)) return raw.transferFees;
  return [];
}

/**
 * Fetches society transfer fee records (admin/committee view) with `res.data`
 * normalized to an array via `extractTransferFeeList`.
 */
export const getTransferFees = async (params = {}) => {
  const res = await api.get("/transfer-fees", { params });
  return {
    ...res,
    data: extractTransferFeeList(res?.data),
  };
};

/**
 * Fetches transfer fee records belonging to the signed-in resident with
 * `res.data` normalized to an array via `extractTransferFeeList`.
 */
export const getMyTransferFees = async (params = {}) => {
  const res = await api.get("/transfer-fees/my", { params });
  return {
    ...res,
    data: extractTransferFeeList(res?.data),
  };
};

/** Records a new flat ownership transfer fee charge/payment. */
export const createTransferFee = (payload) => api.post("/transfer-fees", payload);

/** Cancels a transfer fee record with an optional audit reason. */
export const cancelTransferFee = (id, reason) => api.post(`/transfer-fees/${id}/cancel`, { reason });

/** Fetches printable/structured receipt data for a specific transfer fee. */
export const getTransferFeeReceipt = (id) => api.get(`/transfer-fees/${id}/receipt`);

/** Downloads transfer fee records as a binary Excel blob (`responseType: "blob"`). */
export const exportTransferFeesExcel = (params = {}) =>
  api.get("/transfer-fees/export", { params, responseType: "blob" });

/**
 * Formats a numeric value as Indian Rupees (e.g., `₹5,000`), defaulting falsy inputs to `0`.
 */
export function formatAmount(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`;
}

/**
 * Formats a date value in `en-IN` short style (e.g., "14 Apr 2026"),
 * returning an em-dash placeholder when empty or if formatting throws.
 */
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
