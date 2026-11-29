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

    // Call /health endpoint via axios
    const response = await api.get("/health", {
      timeout: 60000, // allow up to 60s for Render cold start
      headers: {
        "x-keep-alive": "true",
      },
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

export function stopKeepAlive() {
  if (keepAliveTimer) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
  isKeepAliveActive = false;
}

/**
 * React hook to observe server health state.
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
