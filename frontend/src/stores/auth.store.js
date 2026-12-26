/**
 * Zustand store managing the signed-in user and authentication lifecycle.
 *
 * Architecture & token handling:
 * - Short-lived `accessToken` is kept strictly in memory via `setAccessToken`
 *   in `src/lib/api.js` (never written to `localStorage`).
 * - Long-lived `refreshToken` is persisted in `localStorage` so sessions
 *   survive page reloads and can be silently rotated inside `loadUser`.
 * - Every account transition (`login`, `register`, `logout`) resets
 *   `useSocietyStore` so no cached societies or React Query data leak across
 *   different user accounts. Resetting sets society `status` to `"idle"`,
 *   which lets `AuthProvider` automatically reload memberships on login.
 *
 * State fields:
 * - `user`: Current user profile object returned by the backend, or `null`.
 * - `isAuthenticated`: Whether a valid session is active.
 * - `isLoading`: Starts `true` until the initial `loadUser` bootstrap resolves.
 */
import { create } from "zustand";
import api, { setAccessToken } from "../lib/api";
import useSocietyStore from "./society.store";
import { clearOfflineQueryCache } from "../lib/offlinePersister";

const useAuthStore = create((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,

  /**
   * Authenticates with email/phone identifier and password, persists the new
   * token pair, clears prior society state, and marks the session active.
   */
  login: async (identifier, password) => {
    const response = await api.post("/auth/login", { identifier, password });
    const { user, accessToken, refreshToken } = response.data.data;
    setAccessToken(accessToken);
    localStorage.setItem("refreshToken", refreshToken);
    useSocietyStore.getState().reset();
    set({ user, isAuthenticated: true });
  },

  /**
   * Registers a new account (including optional `dateOfBirth`), stores tokens,
   * resets society state, and signs the user in immediately.
   */
  register: async (name, email, phone, password, dateOfBirth = null) => {
    const payload = { name, email, phone, password };
    if (dateOfBirth) payload.dateOfBirth = dateOfBirth;
    const response = await api.post("/auth/register", payload);
    const { user, accessToken, refreshToken } = response.data.data;
    setAccessToken(accessToken);
    localStorage.setItem("refreshToken", refreshToken);
    useSocietyStore.getState().reset();
    set({ user, isAuthenticated: true });
  },

  /**
   * Completes forced first-login password setup (e.g., for accounts created
   * by an admin). Rotates tokens and updates `user` in place without clearing
   * the active society context.
   */
  setInitialPassword: async (newPassword) => {
    const response = await api.post("/auth/set-initial-password", { newPassword });
    const { user, accessToken, refreshToken } = response.data.data;
    setAccessToken(accessToken);
    localStorage.setItem("refreshToken", refreshToken);
    set({ user });
    return user;
  },

  /**
   * Clears client-side auth tokens, society selections, and React Query caches,
   * returning the app to an unauthenticated state.
   */
  logout: async () => {
    try {
      await api.post("/auth/logout");
    } catch (_) {}
    setAccessToken(null);
    localStorage.removeItem("refreshToken");
    clearOfflineQueryCache().catch(() => {});
    useSocietyStore.getState().reset();
    set({ user: null, isAuthenticated: false });
  },

  /**
   * Restores an existing session on app startup using the stored refresh token.
   * Exchanges the refresh token for a rotated pair, fetches `/users/profile`,
   * and clears invalid tokens on failure so the user falls back to login.
   */
  loadUser: async () => {
    const refreshToken = localStorage.getItem("refreshToken");

    try {
      const response = await api.post("/auth/refresh", refreshToken ? { refreshToken } : {});
      const { accessToken, refreshToken: newRefresh } = response.data.data;
      setAccessToken(accessToken);
      if (newRefresh) localStorage.setItem("refreshToken", newRefresh);

      const userResponse = await api.get("/users/profile");
      set({ user: userResponse.data.data, isAuthenticated: true, isLoading: false });
    } catch (error) {
      localStorage.removeItem("refreshToken");
      setAccessToken(null);
      set({ isLoading: false });
    }
  },
}));

export default useAuthStore;
