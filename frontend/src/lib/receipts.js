/**
 * @fileoverview Receipt verification, QR payload parsing, and display formatters.
 * Used by the receipt scanner / verification page to decode scanned QR codes
 * (URLs, raw JWTs, or receipt numbers), call the verification endpoint, and
 * format currency and dates in `en-IN` style.
 */

import api from "./api";

/**
 * Extracts a readable message from an API or generic Error object,
 * falling back to `fallback` when none is present.
 */
export function extractApiError(error, fallback = "Operation failed") {
  return (
    error?.response?.data?.error?.message ||
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

/**
 * Parses raw text scanned from a receipt QR code or pasted manually.
 * Supports three formats in order: verification URLs with `t`/`token` query
 * params, bare three-segment JWT strings, and plain receipt numbers/tokens.
 * @param {string} raw - Scanned QR content or user-entered text.
 * @returns {{ token: string|null, rid: string|null, sid: string|null, raw: string }}
 */
export function parseQrPayload(raw) {
  if (!raw) return { token: null, rid: null, sid: null, raw: "" };
  const str = String(raw).trim();

  // 1. Direct query param URL: e.g. https://residentone.app/verify-receipt?t=eyJhbG...
  if (str.includes("?")) {
    try {
      // Base URL allows parsing relative query strings such as "?t=...".
      const url = new URL(str, "https://residentone.app");
      const t = url.searchParams.get("t") || url.searchParams.get("token");
      const rid = url.searchParams.get("rid");
      const sid = url.searchParams.get("sid");
      if (t) return { token: t, rid, sid, raw: str };
    } catch {}
  }

  // 2. Pure JWT format: xxx.yyy.zzz
  if (str.split(".").length === 3) {
    return { token: str, rid: null, sid: null, raw: str };
  }

  // 3. Raw receipt number or plain text token
  return { token: str, rid: str, sid: null, raw: str };
}

/**
 * Verifies a receipt token or receipt number against the backend API.
 * Passes `x-society-id` when known so cross-society QR scans resolve cleanly.
 * @param {string} token - Verification JWT or receipt number.
 * @param {string|null} [societyId=null] - Optional society context header value.
 */
export async function verifyReceiptToken(token, societyId = null) {
  if (!token) throw new Error("Missing receipt token or number");
  const headers = {};
  if (societyId) headers["x-society-id"] = societyId;

  const res = await api.get("/receipts/verify", {
    params: { t: token },
    headers,
  });
  return res.data?.data ?? res.data;
}

/**
 * Formats a numeric value as Indian Rupees (e.g., `₹1,250`), defaulting falsy inputs to `0`.
 */
export function formatAmount(val) {
  return `₹${Number(val || 0).toLocaleString("en-IN")}`;
}

/**
 * Formats a date value in `en-IN` short style (e.g., "14 Apr 2026"),
 * returning an em-dash placeholder when empty or if formatting throws.
 */
export function formatDate(val) {
  if (!val) return "—";
  try {
    return new Date(val).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}
