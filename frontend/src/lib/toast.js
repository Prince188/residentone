/**
 * @fileoverview Convenience wrapper around `showNotificationToast` for transient toasts.
 * Each severity method (`success`, `error`, `info`, `warning`) accepts either
 * `(title, body)` positional strings or a `{ title, body }` object so callers
 * can invoke the API uniformly across forms and async handlers.
 */

import { showNotificationToast } from "../components/notifications/NotificationToastContainer";

/**
 * Imperative toast API backed by the mounted `NotificationToastContainer`.
 */
export const toast = {
  /** Shows a success toast (accepts `(title, body)` or `{ title, body }`). */
  success: (title, body = "") => {
    showNotificationToast({
      title: typeof title === "string" ? title : title?.title || "Success",
      body: typeof title === "string" ? body : title?.body || "",
      type: "success",
    });
  },
  /** Shows an error toast (accepts `(title, body)` or `{ title, body }`). */
  error: (title, body = "") => {
    showNotificationToast({
      title: typeof title === "string" ? title : title?.title || "Error",
      body: typeof title === "string" ? body : title?.body || "",
      type: "error",
    });
  },
  /** Shows an informational toast (accepts `(title, body)` or `{ title, body }`). */
  info: (title, body = "") => {
    showNotificationToast({
      title: typeof title === "string" ? title : title?.title || "Info",
      body: typeof title === "string" ? body : title?.body || "",
      type: "info",
    });
  },
  /** Shows a warning toast (accepts `(title, body)` or `{ title, body }`). */
  warning: (title, body = "") => {
    showNotificationToast({
      title: typeof title === "string" ? title : title?.title || "Warning",
      body: typeof title === "string" ? body : title?.body || "",
      type: "warning",
    });
  },
  /** Forwards a raw options object directly to `showNotificationToast`. */
  custom: (options) => {
    showNotificationToast(options);
  },
};

export default toast;
