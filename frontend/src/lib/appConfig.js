/**
 * @fileoverview API helpers for managing remote mobile app configuration.
 * Covers launcher icons, daily thought content and its reusable quote library,
 * and home-screen promotional ad slots under `/app-config`.
 */

import api from "./api";

/** Fetches the full app configuration for the admin management screen. */
export async function getAdminAppConfig() {
  return api.get("/app-config/admin");
}

/** Updates the active mobile launcher icon configuration. */
export async function updateLauncherIcon(payload) {
  return api.patch("/app-config/launcher-icon", payload);
}

/** Updates the active daily thought settings (mode, selected quote, schedule, etc.). */
export async function updateDailyThought(payload) {
  return api.patch("/app-config/daily-thought", payload);
}

/** Appends a new quote item to the daily thought library. */
export async function addLibraryThought(payload) {
  return api.post("/app-config/daily-thought/library", payload);
}

/** Edits an existing daily thought library entry by `itemId`. */
export async function updateLibraryThought(itemId, payload) {
  return api.patch(`/app-config/daily-thought/library/${itemId}`, payload);
}

/** Removes an entry from the daily thought library by `itemId`. */
export async function deleteLibraryThought(itemId) {
  return api.delete(`/app-config/daily-thought/library/${itemId}`);
}

/** Restores the daily thought library back to its built-in default quotes. */
export async function resetLibraryThoughts() {
  return api.post("/app-config/daily-thought/library/reset");
}

/** Saves the ordered list and display settings for home-screen ads. */
export async function updateHomeAds(payload) {
  return api.patch("/app-config/home-ads", payload);
}

/**
 * Uploads a home-screen ad image as `multipart/form-data` under the `image` field.
 * Lets Axios/browser set the multipart boundary header automatically.
 */
export async function uploadHomeAdImage(file) {
  const formData = new FormData();
  formData.append("image", file);
  return api.post("/app-config/home-ads/upload-image", formData);
}

/** Fetches the public/client-facing configuration consumed by the mobile app. */
export async function getMobileAppConfig() {
  return api.get("/app-config/mobile");
}
