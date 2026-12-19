/**
 * @fileoverview Standalone printable HTML receipt generator for amenity bookings.
 * Callers pass the response object from `getBookingReceipt()` into
 * `buildAmenityReceiptHtml()` and render the returned HTML document in a print window
 * or iframe. Styling is inlined with `print-color-adjust: exact` so watermarks, pills,
 * and hero banners survive browser PDF/print export.
 */

/**
 * Escapes HTML special characters before interpolating user- or backend-provided
 * strings into the receipt markup. Returns an empty string for `null`/`undefined`.
 */
function escapeHtml(s) {
  if (s == null) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Formats an ISO date string using Indian long-date conventions (e.g., "12 April 2026").
 * Returns an em dash when the input is missing or cannot be formatted.
 */
function fmtDateLong(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

/** Formats a numeric rupee amount with Indian digit grouping (e.g., `₹1,25,000`). */
function fmtMoney(n) {
  return `₹${Number(n || 0).toLocaleString("en-IN")}`;
}

/**
 * Builds a complete, self-contained HTML document for an amenity booking receipt.
 * Normalizes missing fields across `amenityBooking`, `payment`, `society`, and `unit`
 * payloads so the template handles free bookings, paid bookings, and cancelled/reversed
 * receipts cleanly. Cancelled receipts switch to red styling, a struck-through total,
 * and a "CANCELLED" watermark.
 */
export function buildAmenityReceiptHtml(data) {
  const bk = data?.amenityBooking || {};
  const pay = data?.payment || {};
  const soc = data?.society || {};
  const unit = data?.unit || {};

  // Treat a receipt as voided if explicitly flagged, cancelled on the booking, or reversed on payment.
  const isVoided = Boolean(data?.isVoided || bk.status === "cancelled" || pay.isReversed);
  const amount = Number(pay.amount ?? bk.amount ?? 0);
  const fee = Number(pay.fee ?? bk.fee ?? 0);
  const totalAmount = Number(pay.totalAmount ?? bk.totalAmount ?? amount + fee);
  const isFree = amount <= 0 && totalAmount <= 0;

  const receiptNo = data?.receiptNo || bk.receiptNo || pay.receiptNo || "—";
  const paidOnLong = fmtDateLong(pay.paidOn || bk.paidOn || bk.bookedAt);
  const societyName = soc.name || "Society";
  const societyAddr = soc.address || "";
  const logoUrl = soc.logoUrl || null;

  // Avoid double-prefixing labels that already start with "House" or "Flat".
  const houseLabel = unit.label || bk.unitLabel || "";
  const houseDisplay = houseLabel
    ? `${/^(house|flat)\b/i.test(houseLabel) ? houseLabel : `Flat ${houseLabel}`}${
        unit.block ? ` · Block ${unit.block}` : ""
      }`
    : "—";

  const residentName = bk.residentName || unit.ownerName || "Resident";
  const residentPhone = bk.residentPhone || unit.ownerPhone || "";
  const residentDisplay = residentPhone ? `${residentName} · ${residentPhone}` : residentName;

  const slotLabel = bk.slotLabel || (bk.slot === "full_day" ? "Whole Day" : bk.slot || "—");
  const methodDisplay = pay.method || bk.method || (isFree ? "Free" : "Cash");
  const txnId = pay.razorpayPaymentId || bk.txnId || "";
  const methodFull = txnId ? `${methodDisplay} · ${txnId}` : methodDisplay;

  // Prefer the collecting admin/house identifier, then fall back to a method-appropriate label.
  const receivedBy =
    data?.collectedBy?.houseNumber ||
    data?.collectedBy?.name ||
    pay?.collectedBy?.houseNumber ||
    (methodDisplay.toLowerCase() === "cash"
      ? "Society Office"
      : isFree
      ? "System Auto-Confirmed"
      : "Online Gateway (Auto-verified)");

  const statusPill = isVoided ? "CANCELLED" : isFree ? "CONFIRMED" : "PAID";
  const heroTitle = isVoided ? "BOOKING CANCELLED" : isFree ? "RESERVATION CONFIRMED" : "TOTAL PAID";
  const heroAmount = isFree ? "Free" : fmtMoney(totalAmount);
  const heroSub = isVoided
    ? "This amenity reservation was cancelled and is no longer active."
    : `${bk.amenityName || "Amenity"} · ${bk.date || ""} (${slotLabel})`;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt ${escapeHtml(receiptNo)}</title>
  <style>
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; box-sizing: border-box; }
    body { font-family: Arial, sans-serif; background: #fdfdf8; color: #1a1a1a; margin: 0; padding: 0; }
    .page { max-width: 760px; margin: 0 auto; padding: 28px 28px 32px; background: #fdfdf8; position: relative; min-height: 100vh; }
    .watermark-wrap { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 90; overflow: hidden; }
    .watermark-text { font-size: 52px; font-weight: 900; color: #14543f; opacity: 0.06; text-transform: uppercase; letter-spacing: 4px; transform: rotate(-25deg); text-align: center; line-height: 1.25; user-select: none; max-width: 85%; word-break: break-word; }
    .top-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .digital-head { text-align: right; margin-left: auto; }
    .digital-title { font-size: 13px; font-weight: 800; letter-spacing: 1.2px; color: #14543f; text-transform: uppercase; }
    .digital-no { font-size: 13px; color: #334155; margin-top: 6px; font-weight: 600; }
    .digital-date { font-size: 13px; color: #64748b; margin-top: 2px; }
    .society-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-top: 18px; }
    .society-name { font-size: 24px; font-weight: 800; color: #14543f; line-height: 1.2; }
    .society-addr { font-size: 13px; color: #475569; margin-top: 6px; line-height: 1.4; }
    .status-pill { background: ${isVoided ? "#dc2626" : "#14543f"}; color: #fff; font-size: 14px; font-weight: 800; letter-spacing: 0.8px; padding: 10px 24px; border-radius: 999px; white-space: nowrap; flex-shrink: 0; align-self: center; }
    .hero { margin-top: 18px; background: ${isVoided ? "#fef2f2" : "#eff6ef"}; border: 1px solid ${isVoided ? "#fecaca" : "#e8f0e8"}; border-radius: 16px; padding: 20px 22px; }
    .hero-label { font-size: 12px; font-weight: 700; letter-spacing: 1.4px; color: ${isVoided ? "#991b1b" : "#14543f"}; text-transform: uppercase; }
    .hero-amount { font-size: 32px; font-weight: 800; color: ${isVoided ? "#dc2626" : "#14543f"}; line-height: 1.1; margin-top: 6px; ${isVoided ? "text-decoration: line-through;" : ""} }
    .hero-sub { font-size: 13px; color: ${isVoided ? "#991b1b" : "#475569"}; margin-top: 6px; font-weight: 500; }
    .card { margin-top: 18px; background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px 20px; }
    .card-head { font-size: 13px; font-weight: 800; letter-spacing: 1.2px; color: #14543f; text-transform: uppercase; padding-bottom: 10px; border-bottom: 1px solid #e2e8f0; }
    .row { display: flex; justify-content: space-between; align-items: center; padding: 9px 0; border-bottom: 1px solid #f1f5f9; font-size: 13px; gap: 16px; }
    .row:last-child { border-bottom: none; }
    .lbl { color: #64748b; font-weight: 500; }
    .val { color: #0f172a; font-weight: 700; text-align: right; max-width: 60%; word-break: break-word; }
    .card-total { margin-top: 10px; padding-top: 12px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; }
    .total-lbl { font-size: 14px; font-weight: 800; color: #14543f; text-transform: uppercase; letter-spacing: 0.8px; }
    .total-val { font-size: 18px; font-weight: 800; color: #14543f; }
    .footer { margin-top: 24px; text-align: center; font-size: 11px; color: #94a3b8; line-height: 1.5; }
    @media print {
      body { background: #fff; }
      .page { padding: 16px 20px; }
      .watermark-text { opacity: 0.07 !important; }
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="watermark-wrap" aria-hidden="true">
      <div class="watermark-text" style="${isVoided ? "color:#dc2626; opacity:0.12;" : ""}">${escapeHtml(isVoided ? "CANCELLED" : societyName)}</div>
    </div>

    <div class="top-row">
      <div>
        ${logoUrl ? `<img src="${escapeHtml(logoUrl)}" alt="Logo" style="height:44px; max-width:140px; object-fit:contain; display:block;" />` : ""}
      </div>
      <div class="digital-head">
        <div class="digital-title">AMENITY BOOKING</div>
        <div class="digital-no">#${escapeHtml(receiptNo)}</div>
        <div class="digital-date">${escapeHtml(paidOnLong)}</div>
      </div>
    </div>

    <div class="society-row">
      <div>
        <div class="society-name">${escapeHtml(societyName)}</div>
        ${societyAddr ? `<div class="society-addr">${escapeHtml(societyAddr)}</div>` : ""}
      </div>
      <div class="status-pill">${escapeHtml(statusPill)}</div>
    </div>

    <div class="hero">
      <div class="hero-label">${escapeHtml(heroTitle)}</div>
      <div class="hero-amount">${escapeHtml(heroAmount)}</div>
      <div class="hero-sub">${escapeHtml(heroSub)}</div>
    </div>

    <div class="card">
      <div class="card-head">BOOKING &amp; RESIDENT DETAILS</div>
      <div class="row"><span class="lbl">Amenity</span><span class="val">${escapeHtml(bk.amenityName || "Amenity")}</span></div>
      <div class="row"><span class="lbl">Booking Date</span><span class="val">${escapeHtml(bk.date || "—")}</span></div>
      <div class="row"><span class="lbl">Time Slot</span><span class="val">${escapeHtml(slotLabel)}</span></div>
      <div class="row"><span class="lbl">House / Flat</span><span class="val">${escapeHtml(houseDisplay)}</span></div>
      <div class="row"><span class="lbl">Resident</span><span class="val">${escapeHtml(residentDisplay)}</span></div>
      <div class="row"><span class="lbl">Payment Method</span><span class="val">${escapeHtml(methodFull)}</span></div>
      <div class="row"><span class="lbl">Confirmed / Received By</span><span class="val">${escapeHtml(receivedBy)}</span></div>
      <div class="row"><span class="lbl">Status</span><span class="val" style="color:${isVoided ? "#dc2626" : "#15803d"}">${escapeHtml(isVoided ? "CANCELLED" : "BOOKED")}</span></div>
    </div>

    <div class="card">
      <div class="card-head">PAYMENT SUMMARY</div>
      <div class="row"><span class="lbl">Booking Charge</span><span class="val">${isFree ? "Free" : escapeHtml(fmtMoney(amount))}</span></div>
      ${fee > 0 ? `<div class="row"><span class="lbl">Gateway Fee</span><span class="val">${escapeHtml(fmtMoney(fee))}</span></div>` : ""}
      <div class="card-total">
        <span class="total-lbl">Total Paid</span>
        <span class="total-val">${isFree ? "Free" : escapeHtml(fmtMoney(totalAmount))}</span>
      </div>
    </div>

    <div class="footer">
      This is a computer-generated receipt from ResidentOne. Receipt ID: ${escapeHtml(receiptNo)}<br/>
      For queries, please contact your society office.
    </div>
  </div>
</body>
</html>`;
}
