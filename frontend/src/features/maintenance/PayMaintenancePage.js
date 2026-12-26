/**
 * PayMaintenancePage
 *
 * Payment checkout page (`/maintenance/:unitId/pay?cycle=...`) offering two
 * settlement flows: online payment (Mock, Cashfree Drop-in, or Razorpay
 * fallback) with gateway fee passthrough, and offline cash recording for
 * admins (with optional late-penalty waiver modal).
 *
 * - Route/query params: `:unitId` path param and `?cycle=<cycleId>` query param.
 * - Store/API usage: reads `activeMembership` from `useSocietyStore` to gate
 *   admin cash actions; calls `getCycleUnitDetail`, `createRazorpayOrder`,
 *   `verifyRazorpayPayment`, `recordPayment`, and `openCashfreeCheckout`.
 * - User flows: review base amount, late charge, and gateway fee (2% + GST),
 *   complete online checkout with automatic redirect on success, or record
 *   cash payment (admins) / see office-visit instructions (residents).
 */
import { useState } from "react";
import { Link, useParams, useSearchParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getCycleUnitDetail,
  createRazorpayOrder,
  verifyRazorpayPayment,
  recordPayment,
  extractApiError,
  formatAmount,
  formatDate,
  periodLabel,
} from "../../lib/maintenance";
import useSocietyStore, { selectActiveSociety, selectActiveMembership } from "../../stores/society.store";
import { hasPermission } from "../../lib/permissions";
import { openCashfreeCheckout } from "../../lib/cashfree";
import { deriveBankApprovalState, getSocietyBankStatus } from "../../lib/societies";

/**
 * loadRazorpayScript
 *
 * Dynamically injects the Razorpay Checkout SDK script into `document.body`
 * if it is not already loaded on `window`, resolving to `true` on load or
 * `false` if the script fails to fetch.
 */
function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function PayMaintenancePage() {
  const { unitId } = useParams();
  const [searchParams] = useSearchParams();
  const cycleId = searchParams.get("cycle");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const activeSociety = useSocietyStore(selectActiveSociety);
  const activeMembership = useSocietyStore(selectActiveMembership);
  const canManage = hasPermission(activeMembership?.role, "manage_maintenance");
  const canManageBank = ["society_admin", "super_admin"].includes(activeMembership?.role) || hasPermission(activeMembership?.role, "manage_bank_details");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPenaltyModal, setShowPenaltyModal] = useState(false);
  const [feeInfo, setFeeInfo] = useState(null);

  const bankStatusQuery = useQuery({
    queryKey: ["society-bank-status", activeSociety?.id],
    queryFn: async () => (await getSocietyBankStatus(false)).data.data,
    enabled: Boolean(activeSociety),
    staleTime: 30000,
  });
  const bankApproval = deriveBankApprovalState(bankStatusQuery.data || activeSociety);
  const isOnlineEnabled = bankStatusQuery.isSuccess || activeSociety ? bankApproval.isOnlinePaymentEnabled : true;

  // Record an offline cash payment (with optional `waivePenalty` flag when
  // overdue), invalidate maintenance queries, and return to the unit detail view.
  const recordCashMutation = useMutation({
    mutationFn: (payload = {}) => recordPayment(cycleId, unitId, { method: "Cash", ...payload }).then((r) => r.data.data),
    onSuccess: () => {
      setShowPenaltyModal(false);
      setSuccess("Cash payment recorded successfully. Receipt generated.");
      queryClient.invalidateQueries({ queryKey: ["maintenance"] });
      setTimeout(() => navigate(`/maintenance/${unitId}?cycle=${cycleId}`), 1500);
    },
    onError: (e) => {
      setShowPenaltyModal(false);
      setError(extractApiError(e, "Failed to record cash payment"));
    },
  });

  // Fetch the unit's current billing record, amount, status, and cycle metadata.
  const detailQuery = useQuery({
    queryKey: ["maintenance", "unit-detail", cycleId, unitId],
    queryFn: async () => (await getCycleUnitDetail(cycleId, unitId)).data.data,
    enabled: Boolean(cycleId && unitId),
  });

  // Create an online payment order via the backend and route into the matching
  // checkout flow: mock verification (dev/no keys), Cashfree Drop-in (primary),
  // or Razorpay Checkout JS (fallback).
  const createOrderMutation = useMutation({
    mutationFn: async () => {
      const res = await createRazorpayOrder(cycleId, unitId, 1);
      return res.data.data;
    },
    onSuccess: async (order) => {
      setFeeInfo(order);
      setError("");
      // If mock order (no real keys), simulate success directly
      if (order.isMock) {
        // Mock: directly verify with fake payment id
        const fakePaymentId = `pay_mock_${Date.now()}`;
        const fakeSignature = `sig_mock_${Date.now()}`;
        try {
          await verifyRazorpayPayment(cycleId, unitId, {
            razorpayOrderId: order.id,
            razorpayPaymentId: fakePaymentId,
            razorpaySignature: fakeSignature,
            months: 1,
          });
          setSuccess(`Payment successful (mock) — ₹${order.total}. Receipt generated.`);
          queryClient.invalidateQueries({ queryKey: ["maintenance"] });
          setTimeout(() => navigate(`/maintenance/${unitId}?cycle=${cycleId}`), 1500);
        } catch (e) {
          setError(extractApiError(e, "Mock verification failed."));
        }
        return;
      }

      // Cashfree Dropin Checkout (with automatic split to society)
      if (order.paymentSessionId) {
        try {
          await openCashfreeCheckout({
            paymentSessionId: order.paymentSessionId,
            mode: order.env || "sandbox",
            onSuccess: async () => {
              try {
                await verifyRazorpayPayment(cycleId, unitId, {
                  orderId: order.id,
                  cfOrderId: order.cfOrderId,
                  months: 1,
                });
                setSuccess(`Payment successful — ₹${order.total} paid. Receipt generated.`);
                queryClient.invalidateQueries({ queryKey: ["maintenance"] });
                setTimeout(() => navigate(`/maintenance/${unitId}?cycle=${cycleId}`), 1500);
              } catch (e) {
                // Webhook might already have processed it
                setSuccess(`Payment confirmed — ₹${order.total} paid.`);
                queryClient.invalidateQueries({ queryKey: ["maintenance"] });
                setTimeout(() => navigate(`/maintenance/${unitId}?cycle=${cycleId}`), 1500);
              }
            },
            onFailure: (err) => {
              setError(err?.message || "Payment cancelled or failed");
            },
          });
        } catch (err) {
          setError(err?.message || "Failed to launch Cashfree checkout");
        }
        return;
      }

      // Real checkout fallback
      // Load Razorpay SDK on demand and open its modal checkout handler.
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        setError("Failed to load payment checkout SDK. Check internet.");
        return;
      }
      const options = {
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "ResidentOne",
        description: `Maintenance ${order.receipt}`,
        order_id: order.id,
        config: {
          display: {
            preferences: { show_default_blocks: true },
          },
        },
        handler: async function (response) {
          try {
            await verifyRazorpayPayment(cycleId, unitId, {
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
              months: 1,
            });
            setSuccess(`Payment successful — ₹${order.total} paid. Receipt generated.`);
            queryClient.invalidateQueries({ queryKey: ["maintenance"] });
            setTimeout(() => navigate(`/maintenance/${unitId}?cycle=${cycleId}`), 1500);
          } catch (e) {
            setError(
              extractApiError(
                e,
                "Verification failed. Contact support with payment ID: " +
                  response.razorpay_payment_id
              )
            );
          }
        },
        prefill: { name: "Resident", email: "", contact: "" },
        theme: { color: "#134a36" },
        modal: { ondismiss: () => setError("Payment cancelled.") },
      };
      const rzp = new window.Razorpay(options);
      rzp.open();
    },
    onError: (err) => setError(extractApiError(err, "Failed to create order.")),
  });

  if (!cycleId) return <div className="p-10 text-center">Missing cycle. Go back.</div>;
  if (detailQuery.isLoading) return <div className="p-10 text-center">Loading...</div>;
  if (detailQuery.isError)
    return (
      <div className="p-6 text-center text-error">
        {extractApiError(detailQuery.error, "Load failed")}
      </div>
    );

  // Derive display values and estimate gateway fee (2% + 18% GST rounded up)
  // prior to order creation; replaced by server-returned `feeInfo` once created.
  const r = detailQuery.data;
  const isPaid = ["paid", "late_paid"].includes(r.status);
  const base = r.amount || r.dueAmount || r.cycle.amount;
  const roleLabel =
    r.isOwner ? "Owner" : r.isTenant ? "Renter" : r.houseRole === "owner" ? "Owner" : "Renter";
  const mockFee = Math.ceil(base * 0.02 * 1.18);
  const total = base + mockFee;

  return (
    <div className="mx-auto max-w-xl space-y-5 sm:space-y-6">
      <Link
        to={`/maintenance/${unitId}?cycle=${cycleId}`}
        className="inline-flex items-center gap-1 text-label-md text-on-surface-variant no-underline hover:text-primary"
      >
        <span className="material-symbols-outlined text-[16px]">arrow_back</span> Back
      </Link>
      <h1 className="page-title">Pay Maintenance</h1>
      <p className="page-subtitle">
        House {r.label} · {roleLabel} · {periodLabel(r.cycle.month, r.cycle.year, r.cycle.durationMonths)} · {formatAmount(base)} due
      </p>

      {/* Overdue penalty notice banner shown when the cycle is past due with a fine */}
      {r.status === "overdue" && r.cycle.lateCharge > 0 && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-body-sm font-semibold text-red-800">
          <span className="material-symbols-outlined text-[20px] text-red-600 shrink-0">
            error
          </span>
          <div>
            <p>Late Charge Applied</p>
            <p className="mt-0.5 font-normal text-red-700">
              An overdue charge of {formatAmount(r.cycle.lateCharge)} has been added as the payment
              deadline ({formatDate(r.cycle.dueDate)}) has passed.
            </p>
          </div>
        </div>
      )}

      {/* Already-paid confirmation card vs. Online / Cash payment selection */}
      {isPaid ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
          <span className="material-symbols-outlined text-[36px] text-emerald-600">
            check_circle
          </span>
          <p className="mt-2 text-body-md font-semibold text-emerald-800">
            Already paid — {formatAmount(r.totalAmount || base)} via {r.method}
          </p>
          <p className="text-label-sm text-emerald-700">Receipt: {r.receiptNo}</p>
        </div>
      ) : (
        <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5">
          <h3 className="text-body-md font-semibold text-on-surface">Choose how to pay</h3>

          <div className="mt-4 space-y-3">
            {/* Option 1: Online payment via Cashfree / fallback gateway with fee breakdown */}
            <div className="rounded-xl border-2 border-primary bg-primary/5 p-4">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">payments</span>
                <p className="text-body-md font-semibold text-on-surface">Pay Online (UPI / Cards / Net Banking)</p>
                <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-label-sm text-on-primary">
                  Recommended
                </span>
              </div>
              <div className="mt-3 space-y-1 rounded-lg bg-white p-3 text-body-sm">
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Maintenance ({roleLabel})</span>
                  <span className="font-semibold text-on-surface">{formatAmount(base)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Gateway fee (2% + GST)</span>
                  <span className="font-semibold text-on-surface">
                    +{formatAmount(feeInfo ? feeInfo.fee : mockFee)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-outline-variant pt-2 font-bold">
                  <span>Total you pay</span>
                  <span className="text-primary">
                    {formatAmount(feeInfo ? feeInfo.total : total)}
                  </span>
                </div>
              </div>
              <p className="mt-2 text-label-sm text-on-surface-variant">
                Society gets full {formatAmount(base)} ({roleLabel} rate) — Cashfree keeps fee. Instant
                receipt.
              </p>
              <button
                type="button"
                onClick={() => createOrderMutation.mutate()}
                disabled={!isOnlineEnabled || createOrderMutation.isPending}
                className="mt-3 w-full rounded-full bg-primary px-4 py-2.5 text-label-md font-semibold text-on-primary hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {!isOnlineEnabled
                  ? "Online Payment Unavailable"
                  : createOrderMutation.isPending
                  ? "Creating order..."
                  : `Pay ${formatAmount(feeInfo ? feeInfo.total : total)} Online (Cashfree)`}
              </button>
              {!isOnlineEnabled && (
                <div className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-label-sm text-amber-900">
                  {bankApproval.state === "NOT_CONFIGURED"
                    ? "Online payments are paused because your society has not added its bank details yet."
                    : bankApproval.state === "REJECTED"
                    ? "Online payments are paused because your society's Cashfree bank verification needs attention."
                    : "Online payments are paused while Cashfree verifies your society's bank details."}{" "}
                  {canManageBank ? (
                    <Link to="/society/bank-details" className="font-bold text-primary underline">
                      Update / Check Bank Details
                    </Link>
                  ) : (
                    "Please pay cash at the society office or contact your Society Admin."
                  )}
                </div>
              )}
              {feeInfo?.isMock && (
                <p className="mt-2 text-center text-label-sm text-amber-700">
                  Mock mode — no real Cashfree keys. Will simulate success for testing cash flow.
                </p>
              )}
            </div>

            {/* Option 2: Offline cash payment at society office (admin can mark paid inline) */}
            <div className="rounded-xl border border-outline-variant bg-surface-container-low p-4">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-on-surface-variant">payments</span>
                <p className="text-body-md font-semibold text-on-surface">Pay Cash at Office</p>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-label-sm text-emerald-800">
                  No fee
                </span>
              </div>
              <p className="mt-2 text-body-sm text-on-surface-variant">
                Pay{" "}
                <span className="font-semibold text-on-surface">{formatAmount(base)} only</span>{" "}
                cash at society office. No extra fee. Admin will mark as{" "}
                <span className="font-semibold">Cash</span> and give receipt. Takes 1-2 hours.
              </p>
              <div className="mt-3 rounded-lg bg-amber-50 p-3 text-label-sm text-amber-800">
                <span className="font-semibold">Save {formatAmount(mockFee)}</span> by paying cash —
                but need to visit office.
              </div>
              {canManage ? (
                <button
                  type="button"
                  disabled={recordCashMutation.isPending}
                  onClick={() => {
                    const isOverdue = r.status === "overdue" || (r.cycle?.dueDate && new Date() > new Date(r.cycle.dueDate));
                    const penalty = r.cycle?.lateCharge || 0;
                    if (isOverdue && penalty > 0) {
                      setShowPenaltyModal(true);
                    } else if (window.confirm(`Record offline cash payment of ${formatAmount(base)} for this house? Digital receipt will be generated.`)) {
                      recordCashMutation.mutate({});
                    }
                  }}
                  className="mt-3 block w-full rounded-full bg-emerald-700 py-2 text-center text-label-md font-semibold text-white no-underline hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  {recordCashMutation.isPending ? "Recording Cash Payment..." : "Record Cash / Mark Paid (Admin)"}
                </button>
              ) : (
                <Link
                  to={`/maintenance/${unitId}?cycle=${cycleId}`}
                  className="mt-3 block rounded-full border border-outline-variant bg-surface-container-lowest py-2 text-center text-label-md text-on-surface no-underline hover:border-primary hover:text-primary cursor-pointer"
                >
                  I will pay cash at office
                </Link>
              )}
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-lg bg-error-container px-3 py-2 text-label-md text-on-error-container">
              {error}
            </p>
          )}
          {success && (
            <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-label-md text-emerald-800">
              {success}
            </p>
          )}
          <p className="mt-3 text-center text-label-sm text-outline">
            Due by {formatDate(r.cycle.dueDate)} · Cashfree = online convenience, Cash = save fee
          </p>
        </section>
      )}

      {/* Admin modal to waive or include late penalty when recording overdue cash */}
      {showPenaltyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface-container-lowest p-6 shadow-2xl border border-outline-variant">
            <div className="flex items-center gap-3 text-amber-700">
              <span className="material-symbols-outlined text-[28px]">warning</span>
              <h3 className="text-body-lg font-bold text-on-surface">Overdue Payment Penalty</h3>
            </div>
            <p className="mt-3 text-body-sm text-on-surface-variant">
              This house is overdue. A late penalty fine of <strong>{formatAmount(r?.cycle?.lateCharge)}</strong> applies for this maintenance period.
            </p>
            <p className="mt-2 text-body-sm font-semibold text-on-surface">
              Select how to record this cash payment:
            </p>

            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={() => recordCashMutation.mutate({ waivePenalty: true })}
                className="w-full rounded-xl border border-emerald-600 bg-emerald-50/80 p-4 text-left hover:bg-emerald-100 transition-colors cursor-pointer"
              >
                <div className="font-bold text-emerald-900 text-body-sm">1. Record Without Penalty (Waive)</div>
                <div className="text-xs text-emerald-700 mt-1">
                  Charge base maintenance {formatAmount(r?.amount || r?.cycle?.amount)} only. Penalty fine is waived (₹0).
                </div>
              </button>

              <button
                type="button"
                onClick={() => recordCashMutation.mutate({ waivePenalty: false })}
                className="w-full rounded-xl border border-primary bg-primary/10 p-4 text-left hover:bg-primary/20 transition-colors cursor-pointer"
              >
                <div className="font-bold text-primary text-body-sm">2. Record With Penalty</div>
                <div className="text-xs text-primary/80 mt-1">
                  Charge base {formatAmount(r?.amount || r?.cycle?.amount)} + penalty {formatAmount(r?.cycle?.lateCharge)} = <strong>{formatAmount((r?.amount || r?.cycle?.amount || 0) + (r?.cycle?.lateCharge || 0))}</strong>
                </div>
              </button>
            </div>

            <div className="mt-5 text-right">
              <button
                type="button"
                onClick={() => setShowPenaltyModal(false)}
                className="rounded-full px-5 py-2 text-label-md font-semibold text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
