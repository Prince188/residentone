/**
 * @fileoverview Backend health check and Render cold-start keep-alive manager.
 *
 * Maintains a module-level singleton polling loop and listener set that notifies
 * UI components (such as wake-up banners) of server availability:
 * `'checking' | 'waking' | 'online' | 'offline'`.
 */

import { useState, useEffect } from "react";
import api from "./api";

/**
 * Health check & keep-alive manager for Render-hosted backend.
 *
 * Render spins down free-tier servers after 15 minutes of inactivity.
 * This utility:
 * 1. Pings the health API immediately on page visit to warm up / wake up the server.
 * 2. Continuously pings every 10 minutes while the website tab is open.
 * 3. Immediately re-pings when the user switches back to the tab after being away.
 * 4. Tracks server status ('checking' | 'waking' | 'online' | 'offline').
 */

// Subscribers for status changes
const listeners = new Set();
let currentStatus = "checking"; // 'checking' | 'waking' | 'online' | 'offline'
let isKeepAliveActive = false;
let lastPingTime = 0;
let keepAliveTimer = null;

/**
 * Broadcasts a new server status to all subscribed React hook listeners,
 * isolating listener exceptions so one failing subscriber cannot break others.
 */
function notifyListeners(status) {
  currentStatus = status;
  listeners.forEach((listener) => {
    try {
      listener(status);
    } catch (err) {
      console.error("[KeepAlive] Listener error:", err);
    }
  });
}

/**
 * Direct health check ping to backend.
 * Flags the server as `"waking"` if the request exceeds 3.5s while not yet online,
 * or if the error looks like a Render spin-up (no response, 502/503, or timeout).
 */
export async function pingServerHealth() {
  const startTime = Date.now();
  let slowWarningTimer = null;

  try {
    // If request takes more than 3.5 seconds, server is likely in cold-start / waking up on Render
    slowWarningTimer = setTimeout(() => {
      if (currentStatus !== "online") {
        notifyListeners("waking");
      }
    }, 3500);

    // Call /health endpoint without credentials so permissive health probes never clash with CORS
    const response = await api.get("/health", {
      timeout: 60000, // allow up to 60s for Render cold start
      withCredentials: false,
    });

    if (slowWarningTimer) clearTimeout(slowWarningTimer);
    lastPingTime = Date.now();

    if (response.status === 200) {
      notifyListeners("online");
      return {
        isAlive: true,
        latencyMs: Date.now() - startTime,
        data: response.data,
      };
    }

    notifyListeners("waking");
    return { isAlive: false, latencyMs: Date.now() - startTime };
  } catch (error) {
    if (slowWarningTimer) clearTimeout(slowWarningTimer);

    // If server returned 502/503 or network timed out, Render is likely spinning up
    const isColdStart =
      !error.response ||
      error.response.status === 502 ||
      error.response.status === 503 ||
      error.code === "ECONNABORTED";

    notifyListeners(isColdStart ? "waking" : "offline");
    return {
      isAlive: false,
      latencyMs: Date.now() - startTime,
      error,
    };
  }
}

/**
 * Start keep-alive loop (default: every 10 minutes).
 * Registers tab visibility and browser `online` listeners to re-ping after idle
 * periods or connectivity recovery. Returns a cleanup function that stops the
 * interval and detaches listeners; calling again while active returns `stopKeepAlive`.
 */
export function startKeepAlive(intervalMs = 10 * 60 * 1000) {
  if (isKeepAliveActive) return stopKeepAlive;
  isKeepAliveActive = true;

  // 1. Initial wake-up ping immediately
  pingServerHealth();

  // 2. Periodic heartbeat ping
  keepAliveTimer = setInterval(() => {
    pingServerHealth();
  }, intervalMs);

  // 3. Tab visibility listener: if user comes back after > 9 minutes, ping immediately
  const handleVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      const now = Date.now();
      if (now - lastPingTime > 9 * 60 * 1000) {
        pingServerHealth();
      }
    }
  };

  // 4. Online network listener
  const handleOnline = () => {
    pingServerHealth();
  };

  if (typeof window !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("online", handleOnline);
  }

  return () => {
    stopKeepAlive();
    if (typeof window !== "undefined") {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("online", handleOnline);
    }
  };
}

/**
 * Stops the periodic heartbeat interval and marks the keep-alive loop inactive.
 * Does not detach DOM listeners directly (the cleanup returned by the initial
 * `startKeepAlive()` call handles listener removal).
 */
export function stopKeepAlive() {
  if (keepAliveTimer) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
  isKeepAliveActive = false;
}

/**
 * React hook to observe server health state.
 * Subscribes to module-level status transitions and exposes convenience flags
 * plus a manual `pingNow` trigger for retry buttons.
 */
export function useServerKeepAlive() {
  const [status, setStatus] = useState(currentStatus);

  useEffect(() => {
    const handleStatus = (newStatus) => setStatus(newStatus);
    listeners.add(handleStatus);
    setStatus(currentStatus);

    return () => {
      listeners.delete(handleStatus);
    };
  }, []);

  return {
    status,
    isOnline: status === "online",
    isWaking: status === "waking",
    isChecking: status === "checking",
    pingNow: pingServerHealth,
  };
}
