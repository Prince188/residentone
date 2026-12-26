/**
 * @fileoverview API client, subscription pricing catalog, and helpers for societies.
 * Covers society registration, super-admin lifecycle actions (approve, reject,
 * suspend, archive, delete), platform analytics, subscription order/payment flows,
 * logo uploads, billing-cycle normalization, and pricing calculations.
 */

import api from "./api";

/** Submits a new society registration request. */
export const registerSociety = (payload) => api.post("/societies/register", payload);

/** Lists societies with optional filter/search/pagination query params. */
export const listSocieties = (params) => api.get("/societies", { params });

/** Fetches aggregate society counts and summary metrics for super admins. */
export const getSocietyStats = () => api.get("/societies/stats");

/** Fetches a single society record by ID. */
export const getSociety = (id) => api.get(`/societies/${id}`);

/** Creates a society directly from the admin console, bypassing public signup. */
export const createSocietyManually = (payload) => api.post("/societies", payload);

/** Approves a pending society registration. */
export const approveSociety = (id) => api.patch(`/societies/${id}/approve`);

/** Rejects a pending society registration with an optional reason. */
export const rejectSociety = (id, reason) =>
  api.patch(`/societies/${id}/reject`, { reason });

/** Temporarily suspends an active society. */
export const suspendSociety = (id) => api.patch(`/societies/${id}/suspend`);

/** Reactivates a suspended or inactive society. */
export const activateSociety = (id) => api.patch(`/societies/${id}/activate`);

/** Soft-archives a society so it is hidden from active views without deletion. */
export const archiveSociety = (id) => api.patch(`/societies/${id}/archive`);

/** Restores a previously archived society. */
export const unarchiveSociety = (id) => api.patch(`/societies/${id}/unarchive`);

/** Permanently deletes a society and its associated records. */
export const deleteSocietyPermanently = (id) => api.delete(`/societies/${id}/permanent`);

/** Fetches historical platform growth/usage analytics. */
export const getHistoricalAnalytics = (params) => api.get("/societies/analytics", { params });

/** Fetches cross-society maintenance billing and collection analytics. */
export const getPlatformMaintenanceAnalytics = (params) =>
  api.get("/societies/maintenance-analytics", { params });

/** Fetches cross-society special/festival collections analytics. */
export const getPlatformCollectionsAnalytics = (params) =>
  api.get("/societies/collections-analytics", { params });

/** Updates society profile details or configuration by ID. */
export const updateSociety = (id, payload) => api.patch(`/societies/${id}`, payload);

/** Manually extends a society's subscription validity (admin action). */
export const extendSocietySubscription = (id, payload) =>
  api.post(`/societies/${id}/extend-subscription`, payload);

/** Creates a payment gateway order for a society subscription renewal. */
export const createSubscriptionOrder = (id, payload) =>
  api.post(`/societies/${id}/subscription/order`, payload);

/** Confirms/records a completed society subscription payment. */
export const paySocietySubscription = (id, payload) =>
  api.post(`/societies/${id}/pay-subscription`, payload);

/**
 * Uploads a society logo. Sets `multipart/form-data` explicitly when `payload`
 * is a `FormData` instance (guarded for non-browser environments).
 */
export const uploadSocietyLogo = (payload) => {
  if (typeof FormData !== "undefined" && payload instanceof FormData) {
    return api.post("/societies/upload-logo", payload, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  }
  return api.post("/societies/upload-logo", payload);
};

/** Human-readable display labels for society lifecycle statuses. */
export const SOCIETY_STATUS_LABELS = {
  pending: "Pending",
  active: "Active",
  trial: "Trial",
  rejected: "Rejected",
  suspended: "Suspended",
  churned: "Churned",
  archived: "Archived",
};

/** Display labels for current and legacy subscription plan identifiers. */
export const SUBSCRIPTION_PLAN_LABELS = {
  standard: "All-in-One",
  standard_semi_annual: "6 Months Plan",
  standard_yearly: "12 Months Plan",
  standard_24_months: "24 Months Plan",
  standard_36_months: "36 Months Plan (+4 Mos Extra)",
  starter: "Basic",
  professional: "Standard",
  enterprise: "Premium",
};

/** Per-unit monthly rates (INR) kept for current and legacy plan tiers. */
export const SUBSCRIPTION_PLAN_RATES = {
  standard: 6,
  starter: 6,
  professional: 10,
  enterprise: 15,
};

/** Canonical flat monthly rate per unit (INR) used by `BILLING_DURATIONS` and pricing math. */
export const SUBSCRIPTION_PER_UNIT_MONTHLY_RATE = 6;

/** Available subscription billing duration options shown in renewal/checkout UIs. */
export const BILLING_DURATIONS = [
  {
    id: "semi_annual",
    name: "6 Months",
    fullName: "6 Months (Semi-Annual)",
    subTitle: "Semi-Annual access",
    months: 6,
    extraMonths: 0,
    totalMonths: 6,
    ratePerUnitMonth: SUBSCRIPTION_PER_UNIT_MONTHLY_RATE,
    ratePerUnitPeriod: SUBSCRIPTION_PER_UNIT_MONTHLY_RATE * 6,
    badge: null,
    offerText: null,
  },
  {
    id: "yearly",
    name: "12 Months",
    fullName: "12 Months (Annual)",
    subTitle: "Annual uninterrupted",
    months: 12,
    extraMonths: 0,
    totalMonths: 12,
    ratePerUnitMonth: SUBSCRIPTION_PER_UNIT_MONTHLY_RATE,
    ratePerUnitPeriod: SUBSCRIPTION_PER_UNIT_MONTHLY_RATE * 12,
    badge: "POPULAR",
    popular: true,
    offerText: null,
  },
  {
    id: "24months",
    name: "24 Months",
    fullName: "24 Months (2 Years)",
    subTitle: "2-Year uninterrupted",
    months: 24,
    extraMonths: 0,
    totalMonths: 24,
    ratePerUnitMonth: SUBSCRIPTION_PER_UNIT_MONTHLY_RATE,
    ratePerUnitPeriod: SUBSCRIPTION_PER_UNIT_MONTHLY_RATE * 24,
    badge: null,
    offerText: null,
  },
  {
    id: "36months",
    name: "36 Months",
    fullName: "36 Months (3 Years)",
    subTitle: "3-Year + 4 Months Extra Offer",
    months: 36,
    extraMonths: 4,
    totalMonths: 40,
    ratePerUnitMonth: SUBSCRIPTION_PER_UNIT_MONTHLY_RATE,
    ratePerUnitPeriod: SUBSCRIPTION_PER_UNIT_MONTHLY_RATE * 36,
    badge: "+4 MONTHS EXTRA OFFER",
    popular: true,
    offerText: "4 Months Extra Free — 40 Months Total Validity",
  },
];

/**
 * Maps alternate billing cycle aliases (e.g., `"half_yearly"`, `"6months"`,
 * `"two_years"`, `"three_years"`) onto canonical duration IDs, defaulting to `"yearly"`.
 */
export function normalizeBillingCycle(billingCycle = "yearly") {
  if (["semi_annual", "half_yearly", "6months"].includes(billingCycle)) return "semi_annual";
  if (["24months", "two_years"].includes(billingCycle)) return "24months";
  if (["36months", "three_years"].includes(billingCycle)) return "36months";
  return "yearly";
}

/**
 * Calculates base subscription pricing and validity metadata for a society.
 * Clamps `unitsCount` to at least 1, falls back to the 12-month plan if lookup
 * misses, and excludes bonus `extraMonths` from the billable period total.
 */
export function calculateSocietySubscriptionAmount(unitsCount = 1, billingCycle = "yearly") {
  const units = Math.max(1, Number(unitsCount) || 1);
  const normalized = normalizeBillingCycle(billingCycle);
  const meta = BILLING_DURATIONS.find((d) => d.id === normalized) || BILLING_DURATIONS[1];
  const months = meta.months;
  const extraMonths = meta.extraMonths || 0;
  const totalMonths = meta.totalMonths || months + extraMonths;
  const ratePerUnitMonth = SUBSCRIPTION_PER_UNIT_MONTHLY_RATE;
  const ratePerUnitPeriod = ratePerUnitMonth * months;
  const totalBase = units * ratePerUnitPeriod;

  return {
    billingCycle: normalized,
    isSemiAnnual: normalized === "semi_annual",
    months,
    extraMonths,
    totalMonths,
    units,
    ratePerUnitMonth,
    ratePerUnitPeriod,
    totalBase,
    monthlyRateEffective: units * ratePerUnitMonth,
    meta,
  };
}

/** Human-readable labels for supported residential society property types. */
export const SOCIETY_TYPE_LABELS = {
  apartment: "Apartment",
  row_house: "Row House",
  mixed: "Mixed",
};

/** Fetches the current society's Cashfree bank approval & online payment status. */
export const getSocietyBankStatus = (refresh = false) =>
  api.get("/societies/me/bank-status", { params: refresh ? { refresh: true } : undefined });

/** Triggers a live Cashfree vendor status sync for the current society. */
export const refreshSocietyBankStatus = () => api.post("/societies/me/bank-status/refresh");

const REJECTED_CASHFREE_STATUSES = new Set([
  "ACTION_REQUIRED",
  "BANK_VALIDATION_FAILED",
  "BENE_CREATION_FAILED",
  "KYC_VERIFICATION_FAILED",
  "ON_HOLD",
  "BLOCKED",
  "SYNC_FAILED",
  "INACTIVE",
]);

/**
 * Normalizes society bank & Cashfree approval metadata for consistent UI banners
 * and online-payment gating across dashboard, bank settings, and checkout pages.
 */
export function deriveBankApprovalState(source) {
  const bankConfigured = Boolean(
    source?.bankConfigured ??
      (source?.bankDetails?.accountNumber && source?.bankDetails?.ifsc)
  );
  const vendorId = source?.cashfreeVendorId || null;
  let vendorStatus = String(source?.cashfreeVendorStatus || "").trim().toUpperCase();
  if (!bankConfigured) {
    vendorStatus = "NOT_CONFIGURED";
  } else if (!vendorStatus || vendorStatus === "NOT_CONFIGURED") {
    vendorStatus = "PENDING";
  }

  const remarks = String(source?.cashfreeVendorRemarks || "").trim();
  const docs = Array.isArray(source?.cashfreeVendorDocs) ? source.cashfreeVendorDocs : [];
  const isApproved =
    typeof source?.isOnlinePaymentEnabled === "boolean" && source?.cashfreeVendorStatus !== undefined
      ? Boolean(source.isOnlinePaymentEnabled)
      : bankConfigured && Boolean(vendorId) && vendorStatus === "ACTIVE";
  const isRejected = bankConfigured && REJECTED_CASHFREE_STATUSES.has(vendorStatus);

  const state = !bankConfigured
    ? "NOT_CONFIGURED"
    : isApproved
    ? "APPROVED"
    : isRejected
    ? "REJECTED"
    : "PENDING";

  return {
    bankConfigured,
    cashfreeVendorId: vendorId,
    cashfreeVendorStatus: vendorStatus,
    cashfreeVendorRemarks: remarks,
    cashfreeVendorDocs: docs,
    cashfreeLastSyncedAt: source?.cashfreeLastSyncedAt || null,
    isApproved,
    isOnlinePaymentEnabled: isApproved,
    isRejected,
    state,
  };
}

/**
 * Extracts `response.data.error.message` from a society API error, falling back
 * to `fallback` when unavailable.
 */
export function extractApiError(error, fallback) {
  return error?.response?.data?.error?.message || fallback;
}

/**
 * Converts a backend validation `details` array into a `{ [field]: message }` map,
 * keeping only the first message encountered per field.
 */
export function extractFieldErrors(error) {
  const details = error?.response?.data?.error?.details;
  if (!Array.isArray(details)) return {};
  const map = {};
  for (const d of details) {
    if (d.field && !map[d.field]) map[d.field] = d.message;
  }
  return map;
}
