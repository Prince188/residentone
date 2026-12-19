/**
 * Application bootstrap provider for authentication and society hydration.
 *
 * Wraps the entire router tree in `src/App.js` and gates rendering until the
 * initial session state is resolved:
 * 1. On mount, calls `useAuthStore.loadUser()` to exchange any stored refresh
 *    token for a fresh access token and fetch the user's profile.
 * 2. Once authenticated, triggers `useSocietyStore.loadMySocieties()` whenever
 *    society status is `"idle"` (covering both initial load and fresh login/
 *    registration after `auth.store` resets the society store).
 * 3. Renders a full-screen splash loader while either request is in flight.
 *    After 2.5 seconds it upgrades the message to explain Render free-tier
 *    cold-start delays.
 *
 * Edge case: `loadMySocieties` errors are caught here without advancing
 * `status` to `"ready"`, so a persistent backend failure currently keeps
 * `isPending` true and displays the splash spinner.
 */
import { useEffect, useState } from "react";
import useAuthStore from "../stores/auth.store";
import useSocietyStore from "../stores/society.store";

export default function AuthProvider({ children }) {
  const loadUser = useAuthStore((state) => state.loadUser);
  const isLoading = useAuthStore((state) => state.isLoading);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const societyStatus = useSocietyStore((state) => state.status);
  const loadMySocieties = useSocietyStore((state) => state.loadMySocieties);

  const [isSlowLoading, setIsSlowLoading] = useState(false);

  // Hydrate the authenticated user once when the application mounts.
  useEffect(() => {
    loadUser();
  }, [loadUser]);

  // Fetch the user's society memberships as soon as auth succeeds and the
  // society store is idle (e.g., first boot, login, register, or post-reset).
  useEffect(() => {
    if (!isAuthenticated) return;
    if (societyStatus === "idle") {
      loadMySocieties().catch(() => {});
    }
  }, [isAuthenticated, societyStatus, loadMySocieties]);

  // Block downstream routes until auth finishes and (if signed in) the active
  // society context is ready so protected pages always have society headers.
  const isPending = isLoading || (isAuthenticated && societyStatus !== "ready");

  // Surface a friendlier cold-start message if hydration exceeds 2.5s.
  useEffect(() => {
    if (isPending) {
      const timer = setTimeout(() => setIsSlowLoading(true), 2500);
      return () => clearTimeout(timer);
    }
    setIsSlowLoading(false);
  }, [isPending]);

  // Full-screen bootstrap loader shown while session/society hydration runs.
  if (isPending) {
    return (
      <div className="flex flex-col justify-center items-center h-screen bg-slate-50 dark:bg-slate-900 px-4 text-center">
        <div className="animate-spin w-9 h-9 border-3 border-indigo-600 border-t-transparent rounded-full mb-4" />
        <p className="text-base font-medium text-slate-800 dark:text-slate-200">
          {isSlowLoading ? "Connecting to cloud server..." : "Loading..."}
        </p>
        {isSlowLoading && (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 max-w-sm leading-relaxed">
            Cloud server is spinning up (Render free tier). This may take ~30–45 seconds on first visit.
          </p>
        )}
      </div>
    );
  }

  return children;
}
