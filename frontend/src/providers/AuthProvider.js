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

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (societyStatus === "idle") {
      loadMySocieties().catch(() => {});
    }
  }, [isAuthenticated, societyStatus, loadMySocieties]);

  const isPending = isLoading || (isAuthenticated && societyStatus !== "ready");

  useEffect(() => {
    if (isPending) {
      const timer = setTimeout(() => setIsSlowLoading(true), 2500);
      return () => clearTimeout(timer);
    }
    setIsSlowLoading(false);
  }, [isPending]);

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
