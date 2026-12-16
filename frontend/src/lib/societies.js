import api from "./api";

export const registerSociety = (payload) => api.post("/societies/register", payload);
export const listSocieties = (params) => api.get("/societies", { params });
export const getSocietyStats = () => api.get("/societies/stats");
export const getSociety = (id) => api.get(`/societies/${id}`);
export const createSocietyManually = (payload) => api.post("/societies", payload);
export const approveSociety = (id) => api.patch(`/societies/${id}/approve`);
export const rejectSociety = (id, reason) =>
  api.patch(`/societies/${id}/reject`, { reason });
export const suspendSociety = (id) => api.patch(`/societies/${id}/suspend`);
export const activateSociety = (id) => api.patch(`/societies/${id}/activate`);
export const archiveSociety = (id) => api.patch(`/societies/${id}/archive`);
export const unarchiveSociety = (id) => api.patch(`/societies/${id}/unarchive`);
export const deleteSocietyPermanently = (id) => api.delete(`/societies/${id}/permanent`);

export const getHistoricalAnalytics = (params) => api.get("/societies/analytics", { params });
export const getPlatformMaintenanceAnalytics = (params) =>
  api.get("/societies/maintenance-analytics", { params });
export const getPlatformCollectionsAnalytics = (params) =>
  api.get("/societies/collections-analytics", { params });
export const updateSociety = (id, payload) => api.patch(`/societies/${id}`, payload);
export const extendSocietySubscription = (id, payload) =>
  api.post(`/societies/${id}/extend-subscription`, payload);
export const createSubscriptionOrder = (id, payload) =>
  api.post(`/societies/${id}/subscription/order`, payload);
export const paySocietySubscription = (id, payload) =>
  api.post(`/societies/${id}/pay-subscription`, payload);
export const uploadSocietyLogo = (payload) => {
  if (typeof FormData !== "undefined" && payload instanceof FormData) {
    return api.post("/societies/upload-logo", payload, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  }
  return api.post("/societies/upload-logo", payload);
};

export const SOCIETY_STATUS_LABELS = {
  pending: "Pending",
  active: "Active",
  trial: "Trial",
  rejected: "Rejected",
  suspended: "Suspended",
  churned: "Churned",
  archived: "Archived",
};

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

export const SUBSCRIPTION_PLAN_RATES = {
  standard: 6,
  starter: 6,
  professional: 10,
  enterprise: 15,
};

export const SUBSCRIPTION_PER_UNIT_MONTHLY_RATE = 6;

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

export function normalizeBillingCycle(billingCycle = "yearly") {
  if (["semi_annual", "half_yearly", "6months"].includes(billingCycle)) return "semi_annual";
  if (["24months", "two_years"].includes(billingCycle)) return "24months";
  if (["36months", "three_years"].includes(billingCycle)) return "36months";
  return "yearly";
}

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

export const SOCIETY_TYPE_LABELS = {
  apartment: "Apartment",
  row_house: "Row House",
  mixed: "Mixed",
};

export function extractApiError(error, fallback) {
  return error?.response?.data?.error?.message || fallback;
}

export function extractFieldErrors(error) {
  const details = error?.response?.data?.error?.details;
  if (!Array.isArray(details)) return {};
  const map = {};
  for (const d of details) {
    if (d.field && !map[d.field]) map[d.field] = d.message;
  }
  return map;
}
