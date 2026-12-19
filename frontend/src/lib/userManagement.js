/**
 * @fileoverview Super-admin API helpers for platform-wide user management.
 * Supports listing/filtering all user accounts, editing account attributes,
 * toggling freeze status, and deleting accounts from the admin console.
 */

import api from "./api";

/** Lists all platform users with optional search/filter/pagination query params. */
export const getAllUsersAdmin = (params) => api.get("/users/admin/all", { params });

/** Updates a user account's editable profile or role fields by ID. */
export const updateUserAdmin = (id, payload) => api.patch(`/users/admin/${id}`, payload);

/** Toggles or applies frozen status on a user account to block sign-in/actions. */
export const freezeUserAdmin = (id) => api.patch(`/users/admin/${id}/freeze`);

/** Deletes a user account permanently by ID. */
export const deleteUserAdmin = (id) => api.delete(`/users/admin/${id}`);
