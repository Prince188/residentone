import { useEffect, useState } from "react";

/**
 * Shared modal for choosing All Records vs From/To Date Range before downloading Excel.
 *
 * Resets scope to `"all"` and seeds the date inputs with the current month-to-date range every
 * time the modal opens. Validates that both dates are present and ordered (`from <= to`) when
 * exporting a range.
 *
 * Variants: Internal `"all"` (no filter args) vs `"range"` (`{ from, to }`) export scope modes.
 * Consumers: `AmenityBookingsPage`, `DonationsPage`, `EventExpenseDetailsPage`,
 * `ManageExpensesPage`, `TransferFeesPage`, `SocietyWalletPage`.
 *
 * @param {object} props
 * @param {boolean} props.open - Controls modal visibility; resets local state whenever opened.
 * @param {() => void} props.onClose - Callback invoked on backdrop click (when idle), close button, or Cancel.
 * @param {(range: { from?: string, to?: string }) => void} props.onExport - Invoked with `{}` for All Records or `{ from, to }` for Date Range.
 * @param {boolean} [props.isExporting=false] - Disables closing/submitting and updates CTA label while downloading.
 * @param {string} [props.title="Export Excel Report"] - Modal heading.
 * @param {string} [props.subtitle="Choose all records or filter by date range"] - Supporting text under the title.
 * @param {string} [props.infoText=""] - Optional informational callout rendered above the footer buttons.
 * @param {string} [props.error=""] - External export error displayed when no local validation error is active.
 */
export default function ExcelDateRangeModal({
  open,
  onClose,
  onExport,
  isExporting = false,
  title = "Export Excel Report",
  subtitle = "Choose all records or filter by date range",
  infoText = "",
  error = "",
}) {
  // Export scope ("all" | "range"), ISO date bounds (YYYY-MM-DD), and inline validation message.
  const [mode, setMode] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [validationError, setValidationError] = useState("");

  // Whenever the modal opens, reset to "all" mode and default the range picker to month-to-date (UTC).
  useEffect(() => {
    if (open) {
      const today = new Date().toISOString().slice(0, 10);
      const firstOfMonth = `${today.slice(0, 8)}01`;
      setMode("all");
      setFromDate(firstOfMonth);
      setToDate(today);
      setValidationError("");
    }
  }, [open]);

  if (!open) return null;

  // Validate date range bounds when in "range" mode and delegate the chosen filter payload to `onExport`.
  const handleSubmit = (e) => {
    e.preventDefault();
    if (isExporting) return;
    if (mode === "range") {
      if (!fromDate || !toDate) {
        setValidationError("Please select both From Date and To Date.");
        return;
      }
      if (fromDate > toDate) {
        setValidationError("From Date cannot be after To Date.");
        return;
      }
      setValidationError("");
      onExport({ from: fromDate, to: toDate });
      return;
    }
    setValidationError("");
    onExport({});
  };

  // Prefer client-side validation messages over parent/API errors until corrected.
  const displayError = validationError || error;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/40"
        onClick={isExporting ? undefined : onClose}
      />
      <div className="relative w-full max-w-md rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 shadow-xl sm:p-6 space-y-4">
        {/* Modal header: download icon, title/subtitle, and close button */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="material-symbols-outlined text-primary text-[24px] mt-0.5">
              download
            </span>
            <div>
              <h3 className="text-title-md font-bold text-on-surface">{title}</h3>
              {subtitle && (
                <p className="text-xs text-on-surface-variant mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isExporting}
            className="rounded-full p-1 text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {displayError && (
          <p className="rounded-lg bg-error-container p-3 text-label-md text-on-error-container">
            {displayError}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Segmented export scope selector: All Records vs Date Range */}
          <div className="space-y-2">
            <label className="text-label-sm font-semibold text-on-surface block">
              Export Scope
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode("all");
                  setValidationError("");
                }}
                className={`rounded-xl border px-3 py-2.5 text-center text-label-md font-semibold transition-colors cursor-pointer ${
                  mode === "all"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-outline-variant bg-white text-on-surface-variant hover:bg-surface-container-low"
                }`}
              >
                All Records
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("range");
                  setValidationError("");
                }}
                className={`rounded-xl border px-3 py-2.5 text-center text-label-md font-semibold transition-colors cursor-pointer ${
                  mode === "range"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-outline-variant bg-white text-on-surface-variant hover:bg-surface-container-low"
                }`}
              >
                Date Range
              </button>
            </div>
          </div>

          {/* Conditional From/To date pickers shown only in "range" scope mode */}
          {mode === "range" && (
            <div className="space-y-3 rounded-xl border border-outline-variant/60 bg-surface-container-low/50 p-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-label-xs font-semibold text-on-surface mb-1 block">
                    From Date
                  </label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => {
                      setFromDate(e.target.value);
                      setValidationError("");
                    }}
                    className="w-full rounded-lg border border-outline-variant bg-white px-2.5 py-1.5 text-body-sm focus:border-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-label-xs font-semibold text-on-surface mb-1 block">
                    To Date
                  </label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => {
                      setToDate(e.target.value);
                      setValidationError("");
                    }}
                    className="w-full rounded-lg border border-outline-variant bg-white px-2.5 py-1.5 text-body-sm focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
              <p className="text-[11px] text-on-surface-variant">
                Includes records dated from <b>{fromDate || "Start"}</b> to{" "}
                <b>{toDate || "Present"}</b>.
              </p>
            </div>
          )}

          {infoText && (
            <div className="rounded-lg bg-surface-container-low p-2.5 text-label-xs text-on-surface-variant flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px] text-primary">
                info
              </span>
              <span>{infoText}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isExporting}
              className="rounded-xl border border-outline-variant bg-surface px-4 py-2 text-sm font-medium text-on-surface hover:bg-surface-container cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isExporting}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary/90 cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              {isExporting ? "Exporting..." : "Download Excel"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
