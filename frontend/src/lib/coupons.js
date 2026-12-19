/**
 * @fileoverview API client helpers for validating promotional coupon codes during
 * checkout and managing coupon records in the super-admin console.
 */

import api from "./api";

/** Validates a coupon code against the target plan/order payload and returns discount details. */
export const validateCouponCode = (payload) => api.post("/coupons/validate", payload);

// Admin API
/** Fetches coupons for the admin table with optional filter/pagination params. */
export const getAdminCoupons = (params) => api.get("/coupons/admin", { params });

/** Creates a new promotional coupon definition. */
export const createAdminCoupon = (payload) => api.post("/coupons/admin", payload);

/** Updates mutable fields on an existing coupon by ID. */
export const updateAdminCoupon = (id, payload) => api.patch(`/coupons/admin/${id}`, payload);

/** Deletes a coupon by ID. */
export const deleteAdminCoupon = (id) => api.delete(`/coupons/admin/${id}`);
