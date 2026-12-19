/**
 * @fileoverview API helpers for self-service user account settings.
 * Handles password updates, account deletion (with optional confirmation payload
 * passed as the DELETE request body), and API error extraction.
 */

import api from "./api";

/** Changes the authenticated user's password after verifying `currentPassword`. */
export async function changePassword({ currentPassword, newPassword }) {
  return api.post("/users/change-password", { currentPassword, newPassword });
}

/**
 * Deletes the authenticated user's account.
 * Passes `payload` inside Axios's `{ data }` config since DELETE omits a body argument.
 */
export async function deleteAccount(payload = {}) {
  return api.delete("/users/delete-account", { data: payload });
}

/**
 * Extracts a readable message from an API or generic Error object,
 * falling back to `fallback` when none is present.
 */
export function extractApiError(err, fallback = "Something went wrong") {
  return (
    err?.response?.data?.error?.message ||
    err?.response?.data?.message ||
    err?.message ||
    fallback
  );
}
