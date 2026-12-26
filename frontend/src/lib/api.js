/**
 * @fileoverview Shared Axios HTTP client, in-memory auth/society context, and Socket.IO URL helper.
 * All feature modules in `src/lib/` import the default `api` instance so Bearer tokens,
 * the active `x-society-id` tenant header, and automatic 401 token refresh work consistently.
 */

import axios from "axios";

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || "/api/v1",
  timeout: 15000,
  withCredentials: true,
});

/** Generates a per-action idempotency key for safe payment/mutation retries. */
export function createIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `idem_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Returns Axios config headers carrying an `Idempotency-Key`. */
export function withIdempotency(key = createIdempotencyKey()) {
  return { headers: { "Idempotency-Key": key } };
}

// Held in memory (not localStorage) so short-lived access tokens are cleared on page reload.
let accessToken = null;
let activeSocietyId = null;

/** Updates the in-memory JWT access token attached to outgoing API requests. */
export function setAccessToken(token) {
  accessToken = token;
}

/** Returns the current in-memory JWT access token, or `null` when unauthenticated. */
export function getAccessToken() {
  return accessToken;
}

/** Sets the society tenant ID sent via `x-society-id`, normalizing falsy values to `null`. */
export function setActiveSocietyId(societyId) {
  activeSocietyId = societyId || null;
}

/** Returns the currently selected society tenant ID, or `null` if none is active. */
export function getActiveSocietyId() {
  return activeSocietyId;
}

/**
 * Resolves the Socket.IO server origin.
 * Prefers `REACT_APP_SOCKET_URL`, otherwise strips `/api/v1` from `REACT_APP_API_URL`,
 * and finally falls back to localhost in dev or the production Render deployment URL.
 */
export function getSocketUrl() {
  if (process.env.REACT_APP_SOCKET_URL) {
    return process.env.REACT_APP_SOCKET_URL;
  }
  if (process.env.REACT_APP_API_URL) {
    return process.env.REACT_APP_API_URL.replace(/\/api\/v1\/?$/, "");
  }
  return window.location.hostname === "localhost"
    ? "http://localhost:5000"
    : "https://residentone.onrender.com";
}

// Request interceptor: attach auth credentials, trace ID, and active society scope.
api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  if (activeSocietyId) {
    config.headers["x-society-id"] = activeSocietyId;
  }
  if (!config.headers["x-request-id"]) {
    config.headers["x-request-id"] = createIdempotencyKey();
  }
  return config;
});

// Response interceptor: on the first 401, attempt a single refresh-token exchange via raw
// `axios.post` (bypassing `api` interceptors to avoid loops) and replay the failed request.
// If refresh fails, clears stored credentials and redirects the browser to `/login`.
// Note: when no `refreshToken` exists in localStorage, the original 401 rejects unchanged.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      const refreshToken = localStorage.getItem("refreshToken");
      try {
        const response = await axios.post(
          `${process.env.REACT_APP_API_URL || "/api/v1"}/auth/refresh`,
          refreshToken ? { refreshToken } : {},
          { withCredentials: true, timeout: 15000 }
        );
        const { accessToken: newAccess, refreshToken: newRefresh } = response.data.data;
        setAccessToken(newAccess);
        if (newRefresh) localStorage.setItem("refreshToken", newRefresh);
        originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        return api(originalRequest);
      } catch (refreshError) {
        localStorage.removeItem("refreshToken");
        setAccessToken(null);
        if (window.location.pathname !== "/login") {
          window.location.href = "/login";
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
