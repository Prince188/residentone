/**
 * @fileoverview API client helpers, enum metadata, and UI formatting utilities for
 * society resident complaints and helpdesk tickets under `/complaints`.
 */

import api from "./api";

/** Fetches complaints matching optional filter/pagination query params. */
export const getComplaints = (params = {}) => api.get("/complaints", { params });

/** Fetches full details for a single complaint ticket by ID. */
export const getComplaint = (id) => api.get(`/complaints/${id}`);

/** Submits a new complaint ticket. */
export const createComplaint = (payload) => api.post("/complaints", payload);

/** Transitions a complaint's workflow status (e.g., `open` -> `in_progress`). */
export const updateComplaintStatus = (id, status) =>
  api.patch(`/complaints/${id}/status`, { status });

/** Assigns a complaint ticket to a staff member or admin by user ID. */
export const assignComplaint = (id, assignedTo) =>
  api.patch(`/complaints/${id}/assign`, { assignedTo });

/** Fetches aggregate complaint counts grouped for dashboard summaries. */
export const getComplaintStats = () => api.get("/complaints/stats");

/** Available complaint categories for filing forms and list filters. */
export const CATEGORIES = [
  { value: "plumbing", label: "Plumbing" },
  { value: "electrical", label: "Electrical" },
  { value: "housekeeping", label: "Housekeeping" },
  { value: "security", label: "Security" },
  { value: "common_area", label: "Common Area" },
  { value: "parking", label: "Parking" },
  { value: "other", label: "Other" },
];

/** Priority options with corresponding Tailwind pill classes. */
export const PRIORITIES = [
  { value: "low", label: "Low", color: "bg-slate-100 text-slate-700" },
  { value: "medium", label: "Medium", color: "bg-amber-100 text-amber-800" },
  { value: "high", label: "High", color: "bg-orange-100 text-orange-800" },
  { value: "urgent", label: "Urgent", color: "bg-red-100 text-red-800" },
];

/** Canonical complaint lifecycle status slugs in display order. */
export const STATUSES = [
  "open",
  "in_progress",
  "on_hold",
  "resolved",
  "closed",
  "reopened",
];

/** Labels, Tailwind styles, and Material icon names for each complaint status. */
export const STATUS_UI = {
  open: {
    label: "Open",
    pill: "bg-slate-100 text-slate-800",
    stripe: "bg-slate-400",
    card: "border-outline-variant bg-surface-container-lowest",
    icon: "radio_button_unchecked",
  },
  in_progress: {
    label: "In Progress",
    pill: "bg-amber-100 text-amber-800",
    stripe: "bg-amber-500",
    card: "border-amber-200 bg-amber-50",
    icon: "hourglass_top",
  },
  on_hold: {
    label: "On Hold",
    pill: "bg-zinc-100 text-zinc-700",
    stripe: "bg-zinc-400",
    card: "border-zinc-200 bg-zinc-50",
    icon: "pause_circle",
  },
  resolved: {
    label: "Resolved",
    pill: "bg-emerald-100 text-emerald-800",
    stripe: "bg-emerald-500",
    card: "border-emerald-200 bg-emerald-50",
    icon: "check_circle",
  },
  closed: {
    label: "Closed",
    pill: "bg-neutral-100 text-neutral-600",
    stripe: "bg-neutral-400",
    card: "border-neutral-200 bg-neutral-50",
    icon: "task_alt",
  },
  reopened: {
    label: "Reopened",
    pill: "bg-red-100 text-red-800",
    stripe: "bg-red-500",
    card: "border-red-200 bg-red-50",
    icon: "restart_alt",
  },
};

/**
 * Extracts a human-readable error from either the top-level API error message
 * or the first validation entry in `error.details`, falling back to `fallback`.
 */
export function extractApiError(error, fallback) {
  return (
    error?.response?.data?.error?.message ||
    error?.response?.data?.error?.details?.[0]?.message ||
    fallback
  );
}

/**
 * Formats a past timestamp as a short relative label ("just now", "5 min ago", etc.),
 * switching to an `en-IN` calendar date once it is 7 days or older.
 * Returns an empty string for falsy input; future timestamps fall into `"just now"`.
 */
export function timeAgo(date) {
  if (!date) return "";
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days > 1 ? "s" : ""} ago`;
  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
