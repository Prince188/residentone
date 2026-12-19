/**
 * @fileoverview API client helpers, billing period formatters, IST due-date checks,
 * and shared status UI tokens for recurring society maintenance cycles under `/maintenance`.
 */

import api from "./api";

/** Short month labels indexed by `month - 1` (1 = Jan, 12 = Dec). */
export const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** Fetches all maintenance billing cycles for the active society. */
export const getCycles = (config = {}) => api.get("/maintenance/cycles", config);

/** Fetches the most recent maintenance billing cycle. */
export const getLatestCycle = (config = {}) => api.get("/maintenance/cycles/latest", config);

/** Fetches per-unit payment rows belonging to a maintenance cycle. */
export const getCycleUnits = (cycleId, config = {}) =>
  api.get(`/maintenance/cycles/${cycleId}/units`, config);

/** Fetches detailed payment information for a single unit inside a billing cycle. */
export const getCycleUnitDetail = (cycleId, unitId) =>
  api.get(`/maintenance/cycles/${cycleId}/units/${unitId}`);

/** Downloads a maintenance cycle's collection report as a binary Excel blob. */
export const exportMaintenanceExcel = (cycleId) =>
  api.get(`/maintenance/cycles/${cycleId}/export`, { responseType: "blob" });

/** Fetches maintenance billing/payment history across cycles for a single unit. */
export const getUnitHistory = (unitId) =>
  api.get(`/maintenance/units/${unitId}/history`);

/** Creates a new maintenance billing cycle. */
export const createCycle = (payload) => api.post("/maintenance/cycles", payload);

/** Updates mutable fields on an existing maintenance cycle. */
export const updateCycle = (cycleId, payload) => api.patch(`/maintenance/cycles/${cycleId}`, payload);

/** Permanently deletes a maintenance cycle by ID. */
export const deleteCycle = (cycleId) => api.delete(`/maintenance/cycles/${cycleId}`);

/** Records a manual/offline maintenance payment for a unit in a cycle. */
export const recordPayment = (cycleId, unitId, payload) =>
  api.post(`/maintenance/cycles/${cycleId}/units/${unitId}/pay`, payload);

/** Reverses/removes a recorded maintenance payment for a unit in a cycle. */
export const removePayment = (cycleId, unitId) =>
  api.post(`/maintenance/cycles/${cycleId}/units/${unitId}/unpay`);

/** Creates a Razorpay order for paying `months` (default 1) of maintenance online. */
export const createRazorpayOrder = (cycleId, unitId, months = 1) =>
  api.post(`/maintenance/cycles/${cycleId}/units/${unitId}/create-order`, { months });

/** Verifies a completed Razorpay payment signature/payload and settles the cycle entry. */
export const verifyRazorpayPayment = (cycleId, unitId, payload) =>
  api.post(`/maintenance/cycles/${cycleId}/units/${unitId}/verify`, payload);

/** Fetches structured receipt data for a unit's paid maintenance entry. */
export const getReceipt = (cycleId, unitId) =>
  api.get(`/maintenance/cycles/${cycleId}/units/${unitId}/receipt`);

/**
 * Extracts a displayable error message from `{ error: { message } }`,
 * falling back to `fallback` when missing.
 */
export function extractApiError(error, fallback) {
  return error?.response?.data?.error?.message || fallback;
}

/** Formats a numeric rupee amount with Indian digit grouping (e.g., `₹2,500`). */
export function formatAmount(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`;
}

/**
 * Returns `true` when `date` (defaulting to today) falls strictly after `dueDate`
 * as calendar days (`YYYY-MM-DD`) in `Asia/Kolkata`, ignoring time-of-day offsets.
 * Falls back to UTC ISO date slicing if `Intl.DateTimeFormat` throws.
 */
export function isAfterDueDay(date, dueDate) {
  if (!dueDate) return false;
  const toDayStr = (d) => {
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(d));
    } catch (_) {
      return new Date(d).toISOString().slice(0, 10);
    }
  };
  return toDayStr(date || new Date()) > toDayStr(dueDate);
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

// Shared status → UI classes (cards, pills)
export const STATUS_UI = {
  paid: {
    label: "Paid",
    card: "border-emerald-200 bg-emerald-50",
    stripe: "bg-emerald-500",
    iconBox: "bg-emerald-100 text-emerald-700",
    pill: "bg-emerald-100 text-emerald-800",
    chip: "bg-emerald-50 text-emerald-800 border-emerald-200",
    icon: "check_circle",
    colorClass: "text-emerald-700",
  },
  pending: {
    label: "Pending",
    card: "border-amber-200 bg-amber-50",
    stripe: "bg-amber-500",
    iconBox: "bg-amber-100 text-amber-700",
    pill: "bg-amber-100 text-amber-800",
    chip: "bg-amber-50 text-amber-800 border-amber-200",
    icon: "schedule",
    colorClass: "text-amber-700",
  },
  overdue: {
    label: "Overdue",
    card: "border-red-200 bg-red-50",
    stripe: "bg-red-500",
    iconBox: "bg-red-100 text-red-700",
    pill: "bg-red-100 text-red-800",
    chip: "bg-red-50 text-red-800 border-red-200",
    icon: "error",
    colorClass: "text-red-700",
  },
  late_paid: {
    label: "Late Paid",
    card: "border-violet-200 bg-violet-50",
    stripe: "bg-violet-500",
    iconBox: "bg-violet-100 text-violet-700",
    pill: "bg-violet-100 text-violet-800",
    chip: "bg-violet-50 text-violet-800 border-violet-200",
    icon: "history_toggle_off",
    colorClass: "text-violet-700",
  },
};

/**
 * Formats a billing cycle start (`month` 1-12, `year`) and span (`durationMonths`)
 * into a human label such as `"Apr 2026"` or `"Apr 2026 - Jun 2026"`, rolling over
 * year boundaries when `durationMonths` extends past December.
 */
export function periodLabel(month, year, durationMonths = 1) {
  if (!month || !year) return "—";
  if (durationMonths <= 1) {
    return `${MONTHS[month - 1] || month} ${year}`;
  }
  const endMonthIndex = (month - 1 + durationMonths - 1) % 12;
  const endYear = year + Math.floor((month - 1 + durationMonths - 1) / 12);
  return `${MONTHS[month - 1]} ${year} - ${MONTHS[endMonthIndex]} ${endYear}`;
}
