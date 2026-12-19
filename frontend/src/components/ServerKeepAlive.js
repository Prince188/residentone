import { useEffect, useState, useRef } from "react";
import { startKeepAlive, useServerKeepAlive } from "../lib/serverKeepAlive";

/**
 * Floating bottom-right status toast that keeps the backend warm on free-tier hosting
 * (Render spins down idle instances) and reports cold-start/offline transitions to the user.
 *
 * Layout role:
 * - Mounted globally as a fixed overlay (`bottom-5 right-5 z-[9999]`).
 * - Renders `null` while the server is healthy or after the user manually dismisses the banner.
 * - Uses `role="status"` and `aria-live="polite"` so screen readers announce connection updates.
 *
 * Props: None (subscribes to shared keep-alive state via `useServerKeepAlive`).
 * Consumers: App root (`src/App.js`).
 */
export default function ServerKeepAlive() {
  const { status, pingNow } = useServerKeepAlive();
  const [showNotification, setShowNotification] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  // Remembers whether the current session transitioned through "waking" so the brief
  // "connected & ready" confirmation only shows after a real cold start, not on normal pings.
  const wasWakingRef = useRef(false);

  // Start the background heartbeat ping loop every 10 minutes (below Render's 15-minute idle timeout)
  // and return the library cleanup function on unmount.
  useEffect(() => {
    const cleanup = startKeepAlive(10 * 60 * 1000); // Ping every 10 mins (Render sleeps at 15m)
    return cleanup;
  }, []);

  // Synchronize banner visibility and dismissal state with keep-alive status transitions.
  // Displays waking/offline alerts persistently until resolved or dismissed, and auto-hides
  // the post-wake online confirmation after 3.5 seconds.
  useEffect(() => {
    if (status === "waking") {
      wasWakingRef.current = true;
      setShowNotification(true);
      setDismissed(false);
    } else if (status === "online" && wasWakingRef.current) {
      setShowNotification(true);
      // Auto-hide success message after 3.5 seconds
      const timer = setTimeout(() => {
        setShowNotification(false);
        wasWakingRef.current = false;
      }, 3500);
      return () => clearTimeout(timer);
    } else if (status === "offline") {
      setShowNotification(true);
    }
  }, [status]);

  if (!showNotification || dismissed) {
    return null;
  }

  return (
    <div
      className="fixed bottom-5 right-5 z-[9999] max-w-sm transition-all duration-300 ease-in-out transform translate-y-0"
      role="status"
      aria-live="polite"
    >
      {/* Waking state: amber spinner banner explaining initial cloud cold-start latency */}
      {status === "waking" && (
        <div className="flex items-start gap-3 bg-amber-50 dark:bg-amber-950/90 text-amber-900 dark:text-amber-100 p-4 rounded-xl shadow-xl border border-amber-300 dark:border-amber-700/60 backdrop-blur-md">
          <div className="mt-0.5 flex-shrink-0">
            <svg
              className="animate-spin h-5 w-5 text-amber-600 dark:text-amber-400"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
          </div>
          <div className="flex-1 text-xs">
            <p className="font-semibold text-sm text-amber-800 dark:text-amber-200">
              Waking up cloud server...
            </p>
            <p className="mt-0.5 text-amber-700 dark:text-amber-300/80 leading-relaxed">
              Render free instance spins down when inactive. First load takes ~30–50s.
            </p>
          </div>
          <button
            onClick={() => setDismissed(true)}
            className="text-amber-500 hover:text-amber-700 dark:text-amber-400 dark:hover:text-amber-200 p-1 rounded-md"
            aria-label="Dismiss"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Post-wake recovery banner: briefly confirms connectivity before auto-dismissing */}
      {status === "online" && wasWakingRef.current && (
        <div className="flex items-center gap-3 bg-emerald-50 dark:bg-emerald-950/90 text-emerald-900 dark:text-emerald-100 px-4 py-3 rounded-xl shadow-xl border border-emerald-300 dark:border-emerald-700/60 backdrop-blur-md animate-fade-in">
          <svg className="h-5 w-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
          </svg>
          <div className="text-xs">
            <p className="font-semibold text-emerald-800 dark:text-emerald-200">Server is connected & ready!</p>
          </div>
        </div>
      )}

      {/* Offline state: rose warning banner with manual retry trigger and dismiss control */}
      {status === "offline" && (
        <div className="flex items-start gap-3 bg-rose-50 dark:bg-rose-950/90 text-rose-900 dark:text-rose-100 p-4 rounded-xl shadow-xl border border-rose-300 dark:border-rose-700/60 backdrop-blur-md">
          <div className="mt-0.5 flex-shrink-0">
            <svg className="h-5 w-5 text-rose-600 dark:text-rose-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <div className="flex-1 text-xs">
            <p className="font-semibold text-rose-800 dark:text-rose-200">Server connection delayed</p>
            <p className="mt-0.5 text-rose-700 dark:text-rose-300/80">
              The server might still be waking up.
            </p>
            <button
              onClick={() => pingNow()}
              className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-md text-xs font-medium transition-colors"
            >
              Retry Connection
            </button>
          </div>
          <button
            onClick={() => setDismissed(true)}
            className="text-rose-500 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-200 p-1 rounded-md"
            aria-label="Dismiss"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
