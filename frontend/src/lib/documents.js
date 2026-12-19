/**
 * @fileoverview API client helpers, category metadata, and formatting utilities for
 * the society document repository (bills, collections, expenses, festival records, etc.).
 */

import api from "./api";

/** Ordered document category definitions with Material icons and Tailwind badge/stripe tokens. */
export const DOCUMENT_CATEGORIES = [
  {
    value: "bill",
    label: "Bills",
    icon: "receipt_long",
    pill: "bg-blue-50 text-blue-700 border-blue-200/60",
    stripe: "bg-blue-500",
    iconBg: "bg-blue-100 text-blue-700",
  },
  {
    value: "collection",
    label: "Collections",
    icon: "volunteer_activism",
    pill: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
    stripe: "bg-emerald-500",
    iconBg: "bg-emerald-100 text-emerald-700",
  },
  {
    value: "expense",
    label: "Expenses",
    icon: "payments",
    pill: "bg-amber-50 text-amber-700 border-amber-200/60",
    stripe: "bg-amber-500",
    iconBg: "bg-amber-100 text-amber-700",
  },
  {
    value: "navratri",
    label: "Navratri",
    icon: "celebration",
    pill: "bg-purple-50 text-purple-700 border-purple-200/60",
    stripe: "bg-purple-500",
    iconBg: "bg-purple-100 text-purple-700",
  },
  {
    value: "other",
    label: "General / Other",
    icon: "folder_open",
    pill: "bg-zinc-100 text-zinc-700 border-zinc-200/60",
    stripe: "bg-zinc-400",
    iconBg: "bg-zinc-100 text-zinc-700",
  },
];

/**
 * Derives a short type label, Material icon, and badge classes from MIME type and filename.
 * Handles PDFs and common image types specifically, falling back to the filename's
 * trailing `.` segment (or `"FILE"`) for everything else.
 */
export function getFileTypeMeta(fileType, fileName = "") {
  const ext = fileName?.toLowerCase().split(".").pop() || "";
  const isPdf = fileType === "application/pdf" || ext === "pdf";
  const isImage = fileType?.startsWith("image/") || ["jpg", "jpeg", "png", "webp", "gif"].includes(ext);

  if (isPdf) {
    return {
      typeLabel: "PDF",
      icon: "picture_as_pdf",
      iconBox: "bg-red-500/10 text-red-600 border border-red-200/60",
      badge: "bg-red-50 text-red-700 border border-red-200/70",
    };
  }
  if (isImage) {
    return {
      typeLabel: ext.toUpperCase() || "IMAGE",
      icon: "image",
      iconBox: "bg-sky-500/10 text-sky-600 border border-sky-200/60",
      badge: "bg-sky-50 text-sky-700 border border-sky-200/70",
    };
  }
  return {
    typeLabel: ext ? ext.toUpperCase() : "FILE",
    icon: "description",
    iconBox: "bg-primary/10 text-primary border border-primary/20",
    badge: "bg-surface-container-high text-on-surface-variant border border-outline-variant",
  };
}

/** Fetches documents for the active society with optional category/search/pagination params. */
export const getDocuments = (params = {}) => api.get("/documents", { params });

/** Uploads a new document `FormData` payload to the society repository. */
export const uploadDocument = (formData) =>
  api.post("/documents", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

/** Downloads a document file as a binary blob by ID. */
export const downloadDocument = (id) =>
  api.get(`/documents/${id}/download`, { responseType: "blob" });

/** Updates metadata fields (title, category, description, etc.) on an existing document. */
export const updateDocument = (id, payload) => api.patch(`/documents/${id}`, payload);

/** Permanently deletes a document by ID. */
export const deleteDocument = (id) => api.delete(`/documents/${id}`);

/**
 * Extracts a displayable error message from `{ error: { message } }` or `{ message }`
 * response envelopes, returning `fallback` when missing.
 */
export function extractApiError(error, fallback) {
  return error?.response?.data?.error?.message || error?.response?.data?.message || fallback;
}

/** Formats a byte count into `B`, `KB`, or `MB`, returning `"—"` for nullish inputs. */
export function formatFileSize(bytes) {
  if (!bytes && bytes !== 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Formats a date value as an `en-IN` short date (e.g., "12 Apr 2026"), or `"—"` when empty. */
export function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
