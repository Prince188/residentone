/**
 * @fileoverview API client helpers, wallet/export utilities, CSV statement generator,
 * and category metadata for society expense tracking under `/expenses` and `/wallet`.
 */

import api from "./api";

/**
 * Extracts a human-readable error message from nested API error envelopes,
 * `error.message`, or the provided `fallback`.
 */
export function extractApiError(error, fallback = "Operation failed") {
  return (
    error?.response?.data?.error?.message ||
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

/** Fetches expenses matching optional filter params and unwraps `r.data?.data ?? r.data`. */
export async function getExpenses(params = {}) {
  const r = await api.get("/expenses", { params });
  return r.data?.data ?? r.data;
}

/** Creates a new society expense voucher and returns the unwrapped response body. */
export async function createExpense(payload) {
  const r = await api.post("/expenses", payload);
  return r.data?.data ?? r.data;
}

/** Updates fields on an existing expense voucher by ID. */
export async function updateExpense(id, payload) {
  const r = await api.patch(`/expenses/${id}`, payload);
  return r.data?.data ?? r.data;
}

/** Deletes/voids an expense voucher, passing `reason` in the DELETE request body. */
export async function deleteExpense(id, reason) {
  const r = await api.delete(`/expenses/${id}`, { data: { reason } });
  return r.data?.data ?? r.data;
}

/** Fetches the aggregate society wallet balance and summary totals. */
export async function getWalletSummary() {
  const r = await api.get("/wallet/summary");
  return r.data?.data ?? r.data;
}

/** Downloads the wallet ledger report as a binary Excel blob. */
export async function exportWalletExcel(params = {}) {
  return api.get("/wallet/export-excel", { params, responseType: "blob" });
}

/** Downloads the server-generated expenses Excel report as a binary blob. */
export async function exportExpensesExcel(params = {}) {
  return api.get("/expenses/export-excel", { params, responseType: "blob" });
}

/**
 * Builds and triggers a browser download of a UTF-8 BOM-prefixed CSV expense statement
 * (the BOM ensures Excel renders currency/Unicode properly). Filters records by
 * `Asia/Kolkata` calendar date when `fromDate` or `toDate` (`YYYY-MM-DD`) are provided.
 */
export function downloadClientExpenseCsv({ eventName = "Event", expenses = [], societyName = "Society", fromDate = "", toDate = "" }) {
  const sanitize = (val) => {
    if (val == null) return '""';
    const s = String(val).replace(/"/g, '""');
    return `"${s}"`;
  };

  // Compare YYYY-MM-DD strings in IST so date filters align with local accounting days.
  const filtered = fromDate || toDate
    ? expenses.filter((item) => {
        const raw = item.date || item.expenseDate || item.createdAt;
        if (!raw) return false;
        const ymd = new Date(raw).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
        if (fromDate && ymd < fromDate) return false;
        if (toDate && ymd > toDate) return false;
        return true;
      })
    : expenses;

  const periodStr = fromDate || toDate ? `${fromDate || "Start"} to ${toDate || "Present"}` : "All Time";

  const rows = [
    [`RESIDENTONE - EXPENSE STATEMENT`],
    [`Society:`, societyName],
    [`Event / Fund Tag:`, eventName],
    [`Period:`, periodStr],
    [`Generated On:`, new Date().toLocaleString("en-IN")],
    [],
    [`S.No`, `Date`, `Expense Title`, `Category`, `Vendor / Payee`, `Payment Mode`, `Amount (INR)`, `Bill Attached`, `Notes`],
  ];

  let totalAmount = 0;
  filtered.forEach((item, index) => {
    const amt = Number(item.amount) || 0;
    totalAmount += amt;
    const cat = (item.category || "others").replace(/_/g, " ").toUpperCase();
    const dateStr = item.date || item.expenseDate ? new Date(item.date || item.expenseDate).toLocaleDateString("en-IN") : "—";
    const hasBill = item.receiptUrl || item.billUrl ? "Yes" : "No";
    rows.push([
      index + 1,
      dateStr,
      item.title || item.description || "—",
      cat,
      item.vendorName || item.payee || "—",
      (item.paymentMethod || item.paymentMode || "cash").replace(/_/g, " ").toUpperCase(),
      amt.toFixed(2),
      hasBill,
      item.notes || "",
    ]);
  });

  rows.push([]);
  rows.push([`TOTAL`, ``, ``, ``, ``, `${filtered.length} Vouchers`, totalAmount.toFixed(2), ``, ``]);

  // Prefix UTF-8 BOM and use CRLF line endings for reliable Excel CSV parsing.
  const csvContent = "\uFEFF" + rows.map((r) => r.map(sanitize).join(",")).join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const cleanName = eventName.replace(/[^a-zA-Z0-9_-]/g, "_");
  const dateTag = fromDate && toDate ? `${fromDate}_to_${toDate}` : fromDate ? `from_${fromDate}` : toDate ? `to_${toDate}` : new Date().toISOString().slice(0, 10);
  link.setAttribute("href", url);
  link.setAttribute("download", `${cleanName}_Expenses_${dateTag}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** Formats a numeric rupee amount with Indian digit grouping (e.g., `₹12,500`). */
export function formatAmount(val) {
  return `₹${Number(val || 0).toLocaleString("en-IN")}`;
}

/** Formats a date value as `en-IN` short date, returning `"—"` when missing or invalid. */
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

/** Preset expense categories with Material icon names and Tailwind badge colors. */
export const EXPENSE_CATEGORIES = [
  { id: "utilities", label: "Utilities", icon: "bolt", bg: "bg-amber-100", text: "text-amber-800" },
  { id: "salaries", label: "Staff Salaries", icon: "badge", bg: "bg-sky-100", text: "text-sky-800" },
  { id: "repairs_amc", label: "Repairs & AMC", icon: "build", bg: "bg-red-100", text: "text-red-800" },
  { id: "events", label: "Events & Functions", icon: "celebration", bg: "bg-purple-100", text: "text-purple-800" },
  { id: "office_supplies", label: "Office & Supplies", icon: "inventory_2", bg: "bg-emerald-100", text: "text-emerald-800" },
  { id: "others", label: "General & Others", icon: "payments", bg: "bg-slate-100", text: "text-slate-800" },
];

/** Returns display metadata for an expense category slug, falling back to a generic entry. */
export function getExpenseCategoryMeta(category = "others") {
  const found = EXPENSE_CATEGORIES.find((c) => c.id === category);
  return found || { id: "others", label: "General Expense", icon: "payments", bg: "bg-slate-100", text: "text-slate-800" };
}
