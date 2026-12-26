import { Link } from "react-router-dom";
import { deriveBankApprovalState } from "../../lib/societies";

/**
 * Dashboard warning banner shown to Society Admins (and delegated committee
 * members with `manage_bank_details`) whenever bank details are missing,
 * pending Cashfree approval, or rejected.
 */
export default function BankSetupBanner({ society, bankStatus }) {
  const meta = deriveBankApprovalState(bankStatus || society);
  if (!society || meta.isOnlinePaymentEnabled) return null;

  const isRejected = meta.state === "REJECTED";
  const isPending = meta.state === "PENDING";

  const containerStyle = isRejected
    ? "border-rose-300 bg-gradient-to-r from-rose-50 via-red-50/70 to-white"
    : isPending
    ? "border-amber-300 bg-gradient-to-r from-amber-50 via-amber-50/60 to-white"
    : "border-amber-400/60 bg-gradient-to-r from-amber-500/10 via-amber-50 to-white";

  const iconBg = isRejected ? "bg-rose-600" : isPending ? "bg-amber-600" : "bg-amber-500";
  const badgeStyle = isRejected
    ? "bg-rose-600 text-white"
    : isPending
    ? "bg-amber-600 text-white"
    : "bg-amber-700 text-white";

  const title = isRejected
    ? "Cashfree Bank Verification Needs Attention"
    : isPending
    ? "Bank Details Pending Cashfree Approval"
    : "Add Society Bank Details for Online Payments";

  const badgeText = isRejected
    ? meta.cashfreeVendorStatus.replace(/_/g, " ")
    : isPending
    ? "PENDING APPROVAL"
    : "ACTION NEEDED";

  const description = isRejected
    ? meta.cashfreeVendorRemarks
      ? `Cashfree could not verify your bank/KYC details (${meta.cashfreeVendorRemarks}). Online payments remain disabled until updated and approved.`
      : "Cashfree rejected or paused your bank verification. Online payments remain disabled until updated and approved."
    : isPending
    ? "Your bank details are saved and waiting for Cashfree approval. Residents cannot pay online until Cashfree marks your account Active."
    : "Residents cannot use online payments (Maintenance, Collections, or Amenities) until you add your society's bank details and Cashfree approves them.";

  const ctaLabel = isRejected
    ? "Fix Bank Details"
    : isPending
    ? "Check Cashfree Status"
    : "Add Bank Details";

  return (
    <div className={`rounded-[24px] border-2 p-4 sm:p-5 shadow-sm ${containerStyle}`}>
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-start gap-3.5 flex-1 min-w-0">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs ${iconBg}`}>
            <span className="material-symbols-outlined text-[24px]">
              {isRejected ? "error" : isPending ? "pending_actions" : "account_balance"}
            </span>
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-body-md font-bold text-slate-900">{title}</h3>
              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${badgeStyle}`}>
                {badgeText}
              </span>
            </div>
            <p className="text-body-sm text-slate-700 leading-relaxed">{description}</p>
          </div>
        </div>

        <Link
          to="/society/bank-details"
          className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-label-md font-bold text-white no-underline shadow-xs transition-opacity hover:opacity-90 ${
            isRejected ? "bg-rose-600" : "bg-primary"
          }`}
        >
          <span>{ctaLabel}</span>
          <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
        </Link>
      </div>
    </div>
  );
}
