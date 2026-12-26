/**
 * @file SocietyBankDetailsPage.js
 * Bank account & direct settlement configuration page for Cashfree Easy Split.
 *
 * Access & Store:
 * - Uses `useSocietyStore` for `activeSociety` and `activeMembership`.
 * - Fetches role permission matrix (`GET /societies/permissions`) and society record
 *   (`GET /societies/me`). Restricted to `society_admin`, `super_admin`, or members
 *   granted the `manage_bank_details` permission.
 *
 * Key Flows:
 * - Real-time IFSC verification calls Razorpay's public IFSC lookup API once 11
 *   alphanumeric characters are entered, displaying bank/branch info and auto-filling
 *   `bankName`.
 * - Validates account holder name, matching numeric account numbers, 11-char IFSC,
 *   and 10-char PAN before persisting via `PATCH /societies/me` (`{ bankDetails }`).
 * - Supports both official society accounts and a designated office-bearer's personal
 *   bank account + PAN.
 */
import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import useSocietyStore, { selectActiveSociety, selectActiveMembership } from "../../stores/society.store";
import { hasPermissionForMembership } from "../../lib/permissions";
import { deriveBankApprovalState, refreshSocietyBankStatus } from "../../lib/societies";
import api from "../../lib/api";

export default function SocietyBankDetailsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const activeSociety = useSocietyStore(selectActiveSociety);
  const activeMembership = useSocietyStore(selectActiveMembership);

  // Fetch the society's configurable RBAC matrix to check delegated `manage_bank_details` access.
  const permissionsQuery = useQuery({
    queryKey: ["society-permissions", activeSociety?.id],
    queryFn: async () => (await api.get("/societies/permissions")).data.data,
    enabled: Boolean(activeSociety),
  });

  // Admins always have access; other committee roles require the explicit permission flag.
  const canManageBank =
    activeMembership?.role === "society_admin" ||
    activeMembership?.role === "super_admin" ||
    hasPermissionForMembership(activeMembership, "manage_bank_details", permissionsQuery.data);

  // Fetch society record including saved `bankDetails` and `cashfreeVendorId` sync status.
  // Automatically asks Cashfree for the latest live status when bank details exist and
  // approval is not yet ACTIVE so admins immediately see current verification progress.
  const societyQuery = useQuery({
    queryKey: ["society-me", activeSociety?.id],
    queryFn: async () => {
      const res = (await api.get("/societies/me")).data.data;
      if (res?.bankDetails?.accountNumber && res?.bankDetails?.ifsc && res?.cashfreeVendorStatus !== "ACTIVE") {
        try {
          const fresh = (await refreshSocietyBankStatus()).data.data;
          if (fresh) {
            return { ...res, ...fresh };
          }
        } catch (_) {}
      }
      return res;
    },
    enabled: Boolean(activeSociety),
  });

  const society = societyQuery.data;
  const loadMySocieties = useSocietyStore((s) => s.loadMySocieties);

  // Live Cashfree verification sync mutation
  const refreshStatusMutation = useMutation({
    mutationFn: async () => (await refreshSocietyBankStatus()).data.data,
    onSuccess: (statusData) => {
      queryClient.invalidateQueries({ queryKey: ["society-me"] });
      queryClient.invalidateQueries({ queryKey: ["society-bank-status"] });
      loadMySocieties().catch(() => {});
      if (statusData?.isOnlinePaymentEnabled) {
        setSuccessMsg("Confirmed with Cashfree: Your bank account is Active and approved for online payments!");
        setErr("");
      } else if (statusData?.state === "REJECTED") {
        setErr(
          statusData.cashfreeVendorRemarks
            ? `Cashfree status: ${statusData.cashfreeVendorStatus.replace(/_/g, " ")} — ${statusData.cashfreeVendorRemarks}`
            : `Cashfree status: ${statusData.cashfreeVendorStatus.replace(/_/g, " ")}. Please review and update your details.`
        );
        setSuccessMsg("");
      } else {
        setSuccessMsg(
          `Latest Cashfree status: ${String(statusData?.cashfreeVendorStatus || "PENDING").replace(/_/g, " ")}. Online payments unlock once Cashfree marks your account Active.`
        );
        setErr("");
      }
    },
    onError: (e) => {
      setErr(e?.response?.data?.error?.message || e.message || "Could not fetch live status from Cashfree");
      setSuccessMsg("");
    },
  });

  // Form State
  const [form, setForm] = useState({
    accountHolderName: "",
    accountNumber: "",
    confirmAccountNumber: "",
    ifsc: "",
    bankName: "",
    pan: "",
  });

  const [ifscInfo, setIfscInfo] = useState(null);
  const [ifscLoading, setIfscLoading] = useState(false);
  const [ifscError, setIfscError] = useState("");
  const [err, setErr] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Queries Razorpay's public IFSC directory to verify an 11-character code and
  // populate the branch badge + `bankName`. Clears info if length is incomplete
  // or returns a user-facing error if the API rejects the code.
  const lookupIfsc = useCallback(
    async (code) => {
      const clean = code.trim().toUpperCase();
      if (clean.length !== 11) {
        setIfscInfo(null);
        setIfscError("");
        return;
      }
      setIfscLoading(true);
      setIfscError("");
      try {
        const res = await fetch(`https://ifsc.razorpay.com/${clean}`);
        if (res.ok) {
          const data = await res.json();
          setIfscInfo(data);
          if (!form.bankName || form.bankName !== data.BANK) {
            setForm((p) => ({ ...p, bankName: data.BANK || "" }));
          }
        } else {
          setIfscInfo(null);
          setIfscError("Invalid IFSC code. Please verify with your bank cheque/passbook.");
        }
      } catch {
        setIfscInfo(null);
      } finally {
        setIfscLoading(false);
      }
    },
    [form.bankName]
  );

  // Populate existing bank details from the loaded society record and trigger an
  // IFSC lookup so the branch verification badge appears immediately on revisit.
  useEffect(() => {
    if (society) {
      const bank = society.bankDetails || {};
      setForm({
        accountHolderName: bank.accountHolderName || society.name || "",
        accountNumber: bank.accountNumber || "",
        confirmAccountNumber: bank.accountNumber || "",
        ifsc: bank.ifsc || "",
        bankName: bank.bankName || "",
        pan: bank.pan || "",
      });
      if (bank.ifsc && bank.ifsc.length === 11) {
        lookupIfsc(bank.ifsc);
      }
    }
  }, [society, lookupIfsc]);

  // Sanitizes IFSC input to uppercase alphanumeric (max 11 chars) and triggers
  // live lookup once the full code is entered.
  const handleIfscChange = (val) => {
    const clean = val.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);
    setForm((p) => ({ ...p, ifsc: clean }));
    if (clean.length === 11) {
      lookupIfsc(clean);
    } else {
      setIfscInfo(null);
      setIfscError("");
    }
  };

  // Sanitizes PAN input to uppercase alphanumeric capped at 10 characters.
  const handlePanChange = (val) => {
    const clean = val.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
    setForm((p) => ({ ...p, pan: clean }));
  };

  // Saves normalized `bankDetails` to the backend, which synchronizes the society's
  // Easy Split settlement vendor configuration.
  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      return (await api.patch("/societies/me", { bankDetails: payload })).data;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["society-me"] });
      queryClient.invalidateQueries({ queryKey: ["society-permissions"] });
      queryClient.invalidateQueries({ queryKey: ["society-bank-status"] });
      loadMySocieties().catch(() => {});
      const updated = res?.data || {};
      const approval = deriveBankApprovalState(updated);
      if (approval.isOnlinePaymentEnabled) {
        setSuccessMsg("Bank details saved & approved by Cashfree! Online payments and direct settlement are now active.");
        setErr("");
      } else if (approval.state === "REJECTED") {
        setSuccessMsg("");
        setErr(
          approval.cashfreeVendorRemarks
            ? `Bank details saved, but Cashfree returned ${approval.cashfreeVendorStatus.replace(/_/g, " ")}: ${approval.cashfreeVendorRemarks}`
            : `Bank details saved, but Cashfree returned ${approval.cashfreeVendorStatus.replace(/_/g, " ")}. Please review your details.`
        );
      } else {
        setSuccessMsg(
          "Bank details saved and submitted to Cashfree for verification. Online payments will unlock automatically once Cashfree approves your account."
        );
        setErr("");
      }
      setTimeout(() => setSuccessMsg(""), 7000);
    },
    onError: (e) => {
      setErr(e?.response?.data?.error?.message || e.message || "Failed to update bank details");
      setSuccessMsg("");
    },
  });

  // Performs client-side validation for required bank fields, account number match,
  // 11-char IFSC length, and 10-char PAN length before dispatching the save mutation.
  const handleSubmit = (e) => {
    e.preventDefault();
    setErr("");
    setSuccessMsg("");

    if (!form.accountHolderName.trim()) {
      setErr("Account holder name is required.");
      return;
    }
    if (!form.accountNumber.trim()) {
      setErr("Bank account number is required.");
      return;
    }
    if (form.accountNumber.trim() !== form.confirmAccountNumber.trim()) {
      setErr("Account number and Confirm Account Number do not match!");
      return;
    }
    if (!form.ifsc.trim() || form.ifsc.trim().length !== 11) {
      setErr("A valid 11-character IFSC code is required.");
      return;
    }
    if (!form.pan.trim() || form.pan.trim().length !== 10) {
      setErr("A valid 10-character PAN is required for RBI/Cashfree settlement compliance.");
      return;
    }

    saveMutation.mutate({
      accountHolderName: form.accountHolderName.trim(),
      accountNumber: form.accountNumber.trim(),
      ifsc: form.ifsc.trim().toUpperCase(),
      bankName: form.bankName.trim() || ifscInfo?.BANK || "Bank Account",
      pan: form.pan.trim().toUpperCase(),
    });
  };

  // Unauthorized fallback screen shown when the member lacks bank-management access.
  if (!canManageBank) {
    return (
      <div className="max-w-2xl mx-auto py-16 px-4 text-center">
        <div className="w-16 h-16 rounded-3xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto mb-4 border border-amber-200">
          <span className="material-symbols-outlined text-[32px]">lock</span>
        </div>
        <h2 className="text-xl font-bold text-slate-800">Access Restricted</h2>
        <p className="text-sm text-slate-600 mt-2">
          Only the Society Admin or committee members with "Manage Bank Details" permission can configure bank settlement accounts.
        </p>
        <button
          onClick={() => navigate("/dashboard")}
          className="mt-6 px-6 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary-dark transition-colors"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const bankApproval = deriveBankApprovalState(society);
  const isConfigured = bankApproval.bankConfigured;
  const isVendorApproved = bankApproval.isOnlinePaymentEnabled;
  const isVendorRejected = bankApproval.isRejected;

  return (
    <div className="max-w-3xl mx-auto py-8 px-4 sm:px-6">
      {/* Breadcrumbs */}
      <div className="flex items-center gap-2 text-xs text-slate-500 mb-4">
        <button onClick={() => navigate("/dashboard")} className="hover:text-primary transition-colors">
          Dashboard
        </button>
        <span>/</span>
        <button onClick={() => navigate("/society/manage")} className="hover:text-primary transition-colors">
          Society Admin
        </button>
        <span>/</span>
        <span className="text-slate-800 font-semibold">Bank & Settlement Details</span>
      </div>

      {/* Page Header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0 border border-emerald-100 shadow-xs">
              <span className="material-symbols-outlined text-[22px]">account_balance</span>
            </span>
            <span>Bank & Direct Settlement</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Configure your society's official bank account for automated, direct T+1 settlements via Cashfree Easy Split.
          </p>
        </div>
      </div>

      {/* Easy Split Status Banner */}
      <div
        className={`mb-6 p-5 rounded-3xl border transition-all ${
          isVendorApproved
            ? "bg-emerald-50/70 border-emerald-200 text-emerald-950"
            : isVendorRejected
            ? "bg-rose-50/80 border-rose-200 text-rose-950"
            : isConfigured
            ? "bg-amber-50/70 border-amber-200 text-amber-950"
            : "bg-blue-50/70 border-blue-200 text-blue-950"
        }`}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 text-white ${
              isVendorApproved
                ? "bg-emerald-600 shadow-xs"
                : isVendorRejected
                ? "bg-rose-600"
                : isConfigured
                ? "bg-amber-600"
                : "bg-blue-600"
            }`}
          >
            <span className="material-symbols-outlined text-[20px]">
              {isVendorApproved ? "verified" : isVendorRejected ? "error" : isConfigured ? "pending" : "info"}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold">
                {isVendorApproved
                  ? "Approved by Cashfree (Direct Settlement Active)"
                  : isVendorRejected
                  ? `Cashfree Verification Failed (${bankApproval.cashfreeVendorStatus.replace(/_/g, " ")})`
                  : isConfigured
                  ? `Pending Cashfree Approval (${bankApproval.cashfreeVendorStatus.replace(/_/g, " ")})`
                  : "Direct Settlement Not Connected"}
              </h3>
              {bankApproval.cashfreeVendorId && (
                <span
                  className={`text-[11px] font-mono px-2 py-0.5 rounded-full font-semibold ${
                    isVendorApproved
                      ? "bg-emerald-200/70 text-emerald-900"
                      : isVendorRejected
                      ? "bg-rose-200/70 text-rose-900"
                      : "bg-amber-200/70 text-amber-900"
                  }`}
                >
                  Vendor ID: {bankApproval.cashfreeVendorId}
                </span>
              )}
            </div>
            <p className="text-xs mt-1 leading-relaxed opacity-90">
              {isVendorApproved
                ? "Cashfree has verified your vendor account. Resident maintenance dues, collections, and paid amenity bookings are enabled and settle directly into this bank account."
                : isVendorRejected
                ? bankApproval.cashfreeVendorRemarks
                  ? `Reason from Cashfree: ${bankApproval.cashfreeVendorRemarks}. Online payments are paused until updated and approved.`
                  : "Cashfree flagged your bank or PAN/KYC details. Please verify your entries below and save again, or check Cashfree status."
                : isConfigured
                ? "Your bank details are saved and waiting for Cashfree approval. Online payments for residents stay paused until Cashfree marks your vendor Active."
                : "Enter your official society bank account and IFSC below. Online payments will unlock once Cashfree approves your settlement account."}
            </p>

            {bankApproval.cashfreeVendorDocs.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {bankApproval.cashfreeVendorDocs.map((doc, idx) => (
                  <span
                    key={`${doc.docName}-${idx}`}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                      doc.status === "VERIFIED"
                        ? "bg-emerald-100/80 border-emerald-300 text-emerald-900"
                        : "bg-white/80 border-black/10 text-slate-800"
                    }`}
                  >
                    <span>{doc.docName || "Doc"}:</span>
                    <span>{doc.status || "PENDING"}</span>
                  </span>
                ))}
              </div>
            )}

            {isConfigured && (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => refreshStatusMutation.mutate()}
                  disabled={refreshStatusMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-slate-800 border border-black/10 shadow-2xs hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  <span className={`material-symbols-outlined text-[16px] ${refreshStatusMutation.isPending ? "animate-spin" : ""}`}>
                    refresh
                  </span>
                  <span>
                    {refreshStatusMutation.isPending ? "Checking Cashfree..." : "Check Status with Cashfree"}
                  </span>
                </button>
                {bankApproval.cashfreeLastSyncedAt && (
                  <span className="text-[11px] opacity-75">
                    Last checked: {new Date(bankApproval.cashfreeLastSyncedAt).toLocaleString()}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Alerts */}
      {err && (
        <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]">error</span>
          <span>{err}</span>
        </div>
      )}
      {successMsg && (
        <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          <span>{successMsg}</span>
        </div>
      )}

      {/* Account Type Notice */}
      <div className="mb-6 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 text-xs flex items-start gap-2.5">
        <span className="material-symbols-outlined text-primary text-[20px] shrink-0 mt-0.5">verified_user</span>
        <div className="leading-relaxed">
          <span className="font-bold text-slate-900">Personal & Society Accounts Supported: </span>
          If your society doesn't have an official society bank account, you can add any designated resident's personal bank account (e.g. Secretary, Chairman, or Treasurer). Enter their personal Account Holder Name and personal PAN. Cashfree Easy Split will settle resident payments directly into that account.
        </div>
      </div>

      {/* Main Bank Details Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-black/[0.07] p-6 sm:p-8 shadow-sm space-y-5">
        <h2 className="text-base font-bold text-slate-800 flex items-center gap-2 border-b border-black/[0.05] pb-3">
          <span className="material-symbols-outlined text-primary text-[20px]">account_balance_wallet</span>
          <span>Settlement Bank Account</span>
        </h2>

        {/* Account Holder Name */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 flex items-center justify-between" htmlFor="accHolder">
            <span>Account Holder Name (As per Bank Records) <span className="text-rose-500">*</span></span>
            <span className="text-[11px] font-normal text-slate-400">Society Name or Resident Name</span>
          </label>
          <input
            id="accHolder"
            type="text"
            required
            value={form.accountHolderName}
            onChange={(e) => setForm((p) => ({ ...p, accountHolderName: e.target.value }))}
            placeholder="e.g. Prince Patel OR Shree Ram Housing Society"
            className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-800 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none transition-all"
          />
        </div>

        {/* Account Number & Confirm Account Number */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700" htmlFor="accNum">
              Bank Account Number <span className="text-rose-500">*</span>
            </label>
            <input
              id="accNum"
              type="text"
              required
              value={form.accountNumber}
              onChange={(e) => setForm((p) => ({ ...p, accountNumber: e.target.value.replace(/\D/g, "") }))}
              placeholder="e.g. 50200012345678"
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-mono text-slate-800 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none transition-all"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700" htmlFor="confirmAccNum">
              Confirm Account Number <span className="text-rose-500">*</span>
            </label>
            <input
              id="confirmAccNum"
              type="password"
              required
              value={form.confirmAccountNumber}
              onChange={(e) => setForm((p) => ({ ...p, confirmAccountNumber: e.target.value.replace(/\D/g, "") }))}
              placeholder="Re-enter to confirm"
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-mono text-slate-800 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none transition-all"
            />
          </div>
        </div>

        {/* IFSC Code with Auto Detection */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 flex items-center justify-between" htmlFor="ifscCode">
            <span>Bank IFSC Code <span className="text-rose-500">*</span></span>
            <span className="text-[11px] font-normal text-slate-400">11 characters (e.g. HDFC0000240)</span>
          </label>
          <div className="relative">
            <input
              id="ifscCode"
              type="text"
              maxLength={11}
              required
              value={form.ifsc}
              onChange={(e) => handleIfscChange(e.target.value)}
              placeholder="e.g. HDFC0000240"
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-mono uppercase text-slate-800 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none transition-all"
            />
            {ifscLoading && (
              <div className="absolute right-3.5 top-3.5 text-primary">
                <span className="material-symbols-outlined text-[20px] animate-spin">progress_activity</span>
              </div>
            )}
          </div>

          {/* Auto-detected Bank / Branch Badge */}
          {ifscInfo && (
            <div className="mt-2 p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 text-xs text-emerald-950 flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-700 text-[18px]">domain</span>
              <div>
                <span className="font-bold">{ifscInfo.BANK}</span> • {ifscInfo.BRANCH}, {ifscInfo.CITY}
              </div>
            </div>
          )}
          {ifscError && (
            <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1">
              <span className="material-symbols-outlined text-[14px]">warning</span>
              {ifscError}
            </p>
          )}
        </div>

        {/* Society PAN or Authorized Signatory PAN */}
        <div className="space-y-1.5 pt-2">
          <label className="text-xs font-semibold text-slate-700 flex items-center justify-between" htmlFor="panCode">
            <span>PAN (Society PAN or Account Holder's Personal PAN) <span className="text-rose-500">*</span></span>
            <span className="text-[11px] font-normal text-slate-400">10 characters (e.g. HCLPP1234R)</span>
          </label>
          <input
            id="panCode"
            type="text"
            maxLength={10}
            required
            value={form.pan}
            onChange={(e) => handlePanChange(e.target.value)}
            placeholder="e.g. HCLPP1234R or AAATG1234F"
            className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-mono uppercase text-slate-800 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none transition-all"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Required for Cashfree settlement KYC. If using a resident's personal bank account, enter that resident's personal PAN.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="pt-4 flex flex-col sm:flex-row items-center justify-end gap-3 border-t border-black/[0.05]">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="w-full sm:w-auto px-6 py-3 rounded-2xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="w-full sm:w-auto px-8 py-3 rounded-2xl bg-primary text-white text-xs font-bold hover:bg-primary-dark transition-all shadow-[0_4px_16px_rgba(0,105,72,0.25)] flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {saveMutation.isPending ? (
              <>
                <span className="material-symbols-outlined text-[16px] animate-spin">progress_activity</span>
                <span>Connecting with Cashfree...</span>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-[16px]">save</span>
                <span>Save & Connect Direct Settlement</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
