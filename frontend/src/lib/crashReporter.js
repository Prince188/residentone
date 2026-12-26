const API_BASE = process.env.REACT_APP_API_URL || "/api/v1";
let initialized = false;

export function reportClientError(error, extra = {}) {
  try {
    const payload = {
      platform: "web",
      message: error?.message || String(error || "Unknown client error"),
      stack: error?.stack || undefined,
      url: typeof window !== "undefined" ? window.location.href : undefined,
      release: process.env.REACT_APP_VERSION || "1.0.0",
      ...extra,
    };

    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
      navigator.sendBeacon(`${API_BASE}/health/client-errors`, blob);
      return;
    }

    if (typeof fetch === "function") {
      fetch(`${API_BASE}/health/client-errors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    }
  } catch (_) {}
}

export function initCrashReporter() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  window.addEventListener("error", (event) => {
    reportClientError(event.error || new Error(event.message || "Window error"), {
      source: event.filename,
      line: event.lineno,
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason instanceof Error ? event.reason : new Error(String(event.reason || "Unhandled promise rejection"));
    reportClientError(reason, { type: "unhandledrejection" });
  });
}
