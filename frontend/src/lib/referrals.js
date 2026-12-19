/**
 * @fileoverview API helpers for society referral codes and admin reward management.
 * Covers user-facing referral code validation/lookup as well as super-admin
 * endpoints for listing referrals, marking gifts dispatched, and tuning settings.
 */

import api from "./api";

/**
 * Validates a referral code entered during society registration or onboarding.
 * @param {string} code - Referral code to verify.
 */
export const validateReferralCode = (code) => api.post("/referrals/validate", { code });

/** Fetches the signed-in user's own referral code and usage stats. */
export const getMyReferralInfo = () => api.get("/referrals/my-code");

// Admin API
/** Lists all referrals across the platform with optional filter/pagination params. */
export const getAdminReferrals = (params) => api.get("/referrals/admin/all", { params });

/**
 * Marks a referral reward gift as dispatched with optional courier/tracking details.
 * @param {string} id - Referral record identifier.
 * @param {Object} payload - Dispatch metadata.
 */
export const dispatchReferralGift = (id, payload) => api.patch(`/referrals/admin/${id}/dispatch-gift`, payload);

/** Retrieves global referral program settings for the admin console. */
export const getReferralSettings = () => api.get("/referrals/admin/settings");

/** Updates global referral program settings. */
export const updateReferralSettings = (payload) => api.put("/referrals/admin/settings", payload);
