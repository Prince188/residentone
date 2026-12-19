import { useState } from "react";
import { printReceiptHtml } from "../../lib/pdfHelper";
import { buildAmenityReceiptHtml } from "../../lib/amenityReceiptHtml";

/**
 * Modal dialog displaying a formatted amenity booking receipt with PDF print/download support.
 *
 * Consumers: `AmenityBookingsPage`, `AmenityHistoryPage`.
 *
 * @param {object} props
 * @param {boolean} props.open - Controls modal visibility; renders nothing when false.
 * @param {object|null} props.receipt - Receipt payload containing `amenityBooking`, `payment`, `society`, `unit`, `receiptNo`, and `isVoided`.
 * @param {boolean} props.loading - Shows a centered loading spinner while the receipt is being fetched.
 * @param {string} props.error - Error message shown when receipt loading fails.
 * @param {() => void} props.onClose - Callback invoked on backdrop click, header close button, or footer Close button.
 */
export default function AmenityReceiptModal({ open, receipt, loading, error, onClose }) {
  // Tracks whether the printable HTML document is currently being generated and handed to the print helper.
  const [printing, setPrinting] = useState(false);

  // Bail out early when closed so no backdrop or dialog DOM is mounted.
  if (!open) return null;

  // Safely unpack nested receipt sections and derive billing/status flags with sensible fallbacks
  // for free reservations and cancelled (voided) bookings.
  const bk = receipt?.amenityBooking || {};
  const pay = receipt?.payment || {};
  const soc = receipt?.society || {};
  const unit = receipt?.unit || {};
  const isVoided = Boolean(receipt?.isVoided || bk.status === "cancelled");
  const amount = Number(pay.amount ?? bk.amount ?? 0);
  const fee = Number(pay.fee ?? bk.fee ?? 0);
  const totalAmount = Number(pay.totalAmount ?? bk.totalAmount ?? amount + fee);
  const isFree = amount <= 0 && totalAmount <= 0;

  // Format the unit label by prefixing "Flat " only when it doesn't already start with "House" or "Flat",
  // and append the block/wing suffix when available.
  const houseLabel = unit.label || bk.unitLabel || "";
  const houseDisplay = houseLabel
    ? `${/^(house|flat)\b/i.test(houseLabel) ? houseLabel : `Flat ${houseLabel}`}${
        unit.block ? ` · Block ${unit.block}` : ""
      }`
    : "—";

  // Build standalone HTML from the receipt payload and trigger the PDF/print flow,
  // guarding against duplicate clicks while generation is already in progress.
  const handlePrint = async () => {
    if (!receipt || printing) return;
    try {
      setPrinting(true);
      const html = buildAmenityReceiptHtml(receipt);
      await printReceiptHtml(html);
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:p-6 shadow-2xl space-y-4"
      >
        {/* Modal header: icon, title, optional receipt number, and close button */}
        <div className="flex items-center justify-between border-b border-outline-variant/60 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <span className="material-symbols-outlined text-[20px]">receipt_long</span>
            </span>
            <div>
              <h2 className="text-title-md font-bold text-on-surface">Amenity Booking Receipt</h2>
              {receipt?.receiptNo && (
                <p className="font-mono text-label-sm text-on-surface-variant">#{receipt.receiptNo}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Async loading state shown while fetching receipt data */}
        {loading && (
          <div className="py-10 text-center space-y-2 text-on-surface-variant">
            <span className="material-symbols-outlined animate-spin text-[32px] text-primary">
              progress_activity
            </span>
            <p className="text-body-sm font-medium">Loading booking receipt...</p>
          </div>
        )}

        {/* Error banner rendered only once loading completes with an error */}
        {error && !loading && (
          <div className="rounded-xl border border-error/30 bg-error-container p-4 text-body-sm text-on-error-container">
            {error}
          </div>
        )}

        {/* Receipt body: society summary hero, booking/payment key-value breakdown, and print actions */}
        {receipt && !loading && !error && (
          <div className="space-y-4">
            {/* Society + Hero */}
            <div
              className={`rounded-2xl border p-4 ${
                isVoided
                  ? "border-red-200 bg-red-50"
                  : "border-emerald-200 bg-emerald-50/70"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-body-md font-bold text-on-surface">{soc.name}</p>
                  {soc.address && (
                    <p className="text-label-sm text-on-surface-variant">{soc.address}</p>
                  )}
                </div>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-label-sm font-bold ${
                    isVoided
                      ? "bg-red-600 text-white"
                      : "bg-emerald-700 text-white"
                  }`}
                >
                  {isVoided ? "CANCELLED" : isFree ? "CONFIRMED" : "PAID"}
                </span>
              </div>

              <div className="mt-3 pt-3 border-t border-black/10 flex items-baseline justify-between">
                <span className="text-label-sm font-semibold uppercase tracking-wider text-on-surface-variant">
                  {isVoided ? "Booking Voided" : isFree ? "Reservation Fee" : "Total Paid"}
                </span>
                <span
                  className={`text-2xl font-extrabold ${
                    isVoided ? "text-red-600 line-through" : "text-emerald-800"
                  }`}
                >
                  {isFree ? "Free" : `₹${totalAmount.toLocaleString("en-IN")}`}
                </span>
              </div>
            </div>

            {/* Details */}
            <div className="rounded-xl border border-outline-variant bg-surface p-4 space-y-2.5 text-body-sm">
              <div className="flex justify-between gap-3 border-b border-outline-variant/50 pb-2">
                <span className="text-on-surface-variant">Amenity</span>
                <span className="font-semibold text-on-surface text-right">{bk.amenityName}</span>
              </div>
              <div className="flex justify-between gap-3 border-b border-outline-variant/50 pb-2">
                <span className="text-on-surface-variant">Booking Date</span>
                <span className="font-semibold text-on-surface text-right">{bk.date}</span>
              </div>
              <div className="flex justify-between gap-3 border-b border-outline-variant/50 pb-2">
                <span className="text-on-surface-variant">Time Slot</span>
                <span className="font-semibold text-on-surface text-right">
                  {bk.slotLabel || (bk.slot === "full_day" ? "Whole Day" : bk.slot)}
                </span>
              </div>
              <div className="flex justify-between gap-3 border-b border-outline-variant/50 pb-2">
                <span className="text-on-surface-variant">House / Flat</span>
                <span className="font-semibold text-on-surface text-right">{houseDisplay}</span>
              </div>
              <div className="flex justify-between gap-3 border-b border-outline-variant/50 pb-2">
                <span className="text-on-surface-variant">Resident</span>
                <span className="font-semibold text-on-surface text-right">
                  {bk.residentName || "Resident"}
                  {bk.residentPhone ? ` · ${bk.residentPhone}` : ""}
                </span>
              </div>
              <div className="flex justify-between gap-3 border-b border-outline-variant/50 pb-2">
                <span className="text-on-surface-variant">Payment Mode</span>
                <span className="font-semibold text-on-surface text-right">
                  {pay.method || bk.method || (isFree ? "Free" : "Cash")}
                </span>
              </div>
              {pay.razorpayPaymentId && (
                <div className="flex justify-between gap-3 border-b border-outline-variant/50 pb-2">
                  <span className="text-on-surface-variant">Transaction ID</span>
                  <span className="font-mono text-label-sm text-on-surface text-right">
                    {pay.razorpayPaymentId}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <span className="text-on-surface-variant">Date Issued</span>
                <span className="font-semibold text-on-surface text-right">
                  {new Date(pay.paidOn || bk.bookedAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>
            </div>

            {/* Footer actions: dismiss modal or generate/print PDF receipt */}
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-outline-variant px-4 py-2 text-label-md font-semibold text-on-surface hover:bg-surface-container-low cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handlePrint}
                disabled={printing}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2 text-label-md font-semibold text-on-primary hover:bg-primary/90 cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">download</span>
                {printing ? "Preparing..." : "Print / Download PDF"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
