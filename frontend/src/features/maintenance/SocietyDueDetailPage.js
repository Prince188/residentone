/**
 * SocietyDueDetailPage
 *
 * Admin unit-dues detail page (`/dues/:unitId?cycle=...`) enabling society and
 * wing managers to inspect a house's maintenance status for a specific cycle,
 * record payment (with optional overdue penalty waiver), undo an existing
 * payment, and browse the unit's full multi-cycle payment history.
 *
 * - Route/query params: `:unitId` path param and `?cycle=<cycleId>` query param.
 * - Store/API usage: reads `activeSociety` and `activeMembership` from
 *   `useSocietyStore`, checks `manage_maintenance` via `/societies/permissions`,
 *   and calls `getCycleUnitDetail`, `getUnitHistory`, `recordPayment`, and
 *   `removePayment`.
 * - User flows: verify resident contact and billing breakdown, mark unpaid
 *   dues as paid (prompting penalty choice if overdue), revert settled payments,
 *   and expand historical billing cycles.
 */
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import useSocietyStore, { selectActiveMembership, selectActiveSociety } from "../../stores/society.store";
import {
  STATUS_UI,
  extractApiError,
  formatAmount,
  formatDate,
  getCycleUnitDetail,
  getUnitHistory,
  recordPayment,
  removePayment,
} from "../../lib/maintenance";
import api from "../../lib/api";
import { hasPermission } from "../../lib/permissions";

/**
 * DetailRow
 *
 * Key-value row used in the Payment Details card, displaying an em dash when
 * a field value is absent or not applicable.
 */
function DetailRow({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-outline-variant py-2.5 last:border-b-0">
      <span className="shrink-0 text-label-md text-on-surface-variant">{label}</span>
      <span className="truncate text-right text-body-sm font-semibold text-on-surface">
        {value || "—"}
      </span>
    </div>
  );
}

export default function SocietyDueDetailPage() {
  const { unitId } = useParams();
  const [searchParams] = useSearchParams();
  const cycleId = searchParams.get("cycle");
  const queryClient = useQueryClient();
  const activeSociety = useSocietyStore(selectActiveSociety);
  const activeMembership = useSocietyStore(selectActiveMembership);
  const [showHistory, setShowHistory] = useState(false);
  // Fetch effective society permissions so delegated roles with
  // `manage_maintenance` can record or revert payments here.
  const permissionsQuery = useQuery({
    queryKey: ["society-permissions", activeSociety?.id],
    queryFn: async () => (await api.get("/societies/permissions")).data.data,
    enabled: Boolean(activeSociety),
  });
  const canManageMaintenance = hasPermission(activeMembership?.role, "manage_maintenance", permissionsQuery.data);

  // Fetch billing status and amount breakdown for this unit in the selected cycle.
  const detailQuery = useQuery({
    queryKey: ["maintenance", "unit-detail", cycleId, unitId],
    queryFn: async () => (await getCycleUnitDetail(cycleId, unitId)).data.data,
    enabled: Boolean(cycleId && unitId),
  });

  // Fetch all billing cycles for this unit to drive the collapsible history list.
  const historyQuery = useQuery({
    queryKey: ["maintenance", "unit-history", unitId],
    queryFn: async () => (await getUnitHistory(unitId)).data.data,
    enabled: Boolean(unitId),
  });

  const [showPenaltyModal, setShowPenaltyModal] = useState(false);

  // Record a manual payment (accepts optional `{ waivePenalty: boolean }` when
  // overdue) and invalidate cached maintenance queries to refresh all views.
  const payMutation = useMutation({
    mutationFn: (payload = {}) => recordPayment(cycleId, unitId, payload).then((r) => r.data.data),
    onSuccess: () => {
      setShowPenaltyModal(false);
      queryClient.invalidateQueries({ queryKey: ["maintenance"] });
    },
  });

  // Revert a settled payment back to unpaid and refresh cached maintenance state.
  const unpayMutation = useMutation({
    mutationFn: () => removePayment(cycleId, unitId).then((r) => r.data.data),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["maintenance"] }),
  });

  // Gate the page behind `manage_maintenance` permission.
  if (!canManageMaintenance) {
    return (
      <div className="mx-auto max-w-6xl">
        <div className="rounded-xl border border-outline-variant bg-surface-container-low p-10 text-center">
          <span className="material-symbols-outlined text-error text-[40px]">lock</span>
          <h1 className="page-title mt-3">No permission</h1>
          <p className="mt-1 text-body-md text-on-surface-variant">You don’t have permission to manage dues. Ask your Society Admin for <strong>Manage Maintenance</strong>.</p>
          <Link
            to="/dashboard"
            className="mt-4 inline-block text-label-md text-primary no-underline hover:underline"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (!cycleId) {
    return (
      <div className="mx-auto max-w-6xl">
        <div className="rounded-xl border border-outline-variant bg-surface-container-low p-10 text-center">
          <h1 className="page-title">Missing period</h1>
          <p className="page-subtitle">Open this page from the Manage Maintenance grid.</p>
          <Link
            to="/dues"
            className="mt-4 inline-block text-label-md text-primary no-underline hover:underline"
          >
            Back to Manage Maintenance
          </Link>
        </div>
      </div>
    );
  }

  if (detailQuery.isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">
        <div className="h-8 w-40 animate-pulse rounded bg-surface-container-high" />
        <div className="h-48 animate-pulse rounded-2xl bg-surface-container-high" />
      </div>
    );
  }

  if (detailQuery.isError) {
    return (
      <div className="mx-auto max-w-6xl space-y-3">
        <div className="rounded-xl border border-outline-variant bg-surface-container-low p-6 text-center text-body-md text-error">
          {extractApiError(detailQuery.error, "Failed to load house dues.")}
        </div>
        <Link to="/dues" className="inline-block text-label-md text-primary hover:underline">
          Back to Manage Maintenance
        </Link>
      </div>
    );
  }

  const record = detailQuery.data;
  const status = STATUS_UI[record.status];
  const isSettled = ["paid", "late_paid"].includes(record.status);
  const history = historyQuery.data || [];
  const busy = payMutation.isPending || unpayMutation.isPending;

  return (
    <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">
      {/* Header: back link to the cycle grid, unit title, status pill, and resident contact */}
      <section>
        <Link
          to={`/dues?period=${record.cycle.id}`}
          className="mb-1 inline-flex items-center gap-1 text-label-md text-on-surface-variant no-underline hover:text-primary"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          Manage Maintenance
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="page-title">House {record.label}</h1>
          <span
            className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-label-sm font-semibold ${status.pill}`}
          >
            <span className="material-symbols-outlined text-[13px]">{status.icon}</span>
            {status.label}
          </span>
        </div>
        <p className="page-subtitle">
          {record.isRenterOccupied ? "Renter: " : "Owner: "}
          {record.ownerName
            ? `${record.ownerName}${record.ownerPhone ? ` · ${record.ownerPhone}` : ""}`
            : "Not assigned"}
        </p>
      </section>

      {(payMutation.isError || unpayMutation.isError) && (
        <div className="rounded-xl border border-error-container bg-error-container/50 px-4 py-3 text-body-sm font-semibold text-on-error-container">
          {extractApiError(
            payMutation.error || unpayMutation.error,
            "Failed to update payment."
          )}
        </div>
      )}

      {/* Status-colored hero banner with Record Payment or Undo Payment action */}
      <section className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest">
        <div
          className={`p-4 sm:p-6 ${
            isSettled
              ? "bg-gradient-to-br from-emerald-600 via-emerald-700 to-emerald-900"
              : record.status === "overdue"
                ? "bg-gradient-to-br from-red-600 via-red-700 to-red-900"
                : "bg-gradient-to-br from-primary via-primary-container to-on-primary-fixed"
          }`}
        >
          <p className="text-label-md uppercase tracking-[0.14em] text-white/70">
            {new Date(record.cycle.year, record.cycle.month - 1).toLocaleDateString("en-IN", {
              month: "long",
              year: "numeric",
            })}{" "}
            Maintenance
          </p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-headline-md font-bold text-white">
                {isSettled ? formatAmount(record.totalAmount || record.cycle.amount) + " paid" : formatAmount(record.cycle.amount)}
              </p>
              <p className="mt-1 text-label-md text-white/70">
                Due by {formatDate(record.cycle.dueDate)}
              </p>
            </div>
            {!isSettled ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  // If overdue with a configured late charge, prompt admin to waive
                  // or collect the penalty before committing the payment.
                  const isOverdue = record?.status === "overdue" || (record?.cycle?.dueDate && new Date() > new Date(record.cycle.dueDate));
                  const penalty = record?.cycle?.lateCharge || 0;
                  if (isOverdue && penalty > 0) {
                    setShowPenaltyModal(true);
                  } else {
                    payMutation.mutate({});
                  }
                }}
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-label-md text-primary transition-colors hover:bg-primary-fixed disabled:opacity-60 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">task_alt</span>
                {payMutation.isPending ? "Saving..." : "Record Payment"}
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => unpayMutation.mutate()}
                className="inline-flex items-center gap-2 rounded-full border border-white/40 px-4 py-2 text-label-md text-white transition-colors hover:bg-white/10 disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[16px]">undo</span>
                Undo Payment
              </button>
            )}
          </div>
        </div>

        {/* 3-column summary strip: status, billing amount, and due date */}
        <div className="grid grid-cols-3 divide-x divide-outline-variant border-t border-outline-variant">
          <div className="p-4">
            <p className="text-label-sm uppercase tracking-[0.1em] text-on-surface-variant">Status</p>
            <p className={`mt-1 text-body-md font-semibold ${status.colorClass}`}>{status.label}</p>
          </div>
          <div className="p-4">
            <p className="text-label-sm uppercase tracking-[0.1em] text-on-surface-variant">Monthly</p>
            <p className="mt-1 text-body-md font-semibold text-on-surface">
              {formatAmount(record.cycle.amount)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-label-sm uppercase tracking-[0.1em] text-on-surface-variant">Due Date</p>
            <p className="mt-1 text-body-md font-semibold text-on-surface">
              {formatDate(record.cycle.dueDate)}
            </p>
          </div>
        </div>
      </section>

      {/* Detailed billing breakdown, settlement metadata, and unit location */}
      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5">
        <h2 className="text-body-lg font-semibold text-on-surface">Payment Details</h2>
        <div className="mt-2">
          <DetailRow label="Status" value={status.label} />
          <DetailRow
            label="Period"
            value={`${new Date(record.cycle.year, record.cycle.month - 1).toLocaleDateString("en-IN", { month: "long" })} ${record.cycle.year}`}
          />
          <DetailRow label="Maintenance" value={formatAmount(record.baseAmount || record.cycle.amount)} />
          {Number(record.penaltyAmount || 0) > 0 && (
            <DetailRow label="Penalty (Late Fine)" value={formatAmount(record.penaltyAmount)} />
          )}
          <DetailRow label={isSettled ? "Total Paid" : "Total Amount"} value={formatAmount(record.totalAmount || record.cycle.amount)} />
          <DetailRow label="Due Date" value={formatDate(record.cycle.dueDate)} />
          {isSettled && <DetailRow label="Paid On" value={formatDate(record.paidOn)} />}
          {isSettled && <DetailRow label="Payment Method" value={record.method} />}
          {isSettled && <DetailRow label="Receipt No." value={record.receiptNo} />}
          {(record.block || record.floor || record.doorNo) && (
            <DetailRow
              label="Unit Location"
              value={[record.block && `Block ${record.block}`, record.floor && `Floor ${record.floor}`, record.doorNo]
                .filter(Boolean)
                .join(" · ")}
            />
          )}
        </div>
      </section>

      {/* Collapsible Payment History section listing all billing cycles for this unit */}
      <section>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-body-lg font-semibold text-on-surface">Payment History</h2>
            <p className="text-label-sm text-on-surface-variant">
              All cycles for House {record.label}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-label-md no-underline transition-colors ${
              showHistory
                ? "border-primary bg-primary text-on-primary hover:opacity-90"
                : "border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary hover:text-primary"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">history</span>
            History
            <span className="material-symbols-outlined text-[18px]">
              {showHistory ? "expand_less" : "expand_more"}
            </span>
          </button>
        </div>

        {showHistory && (
          <div className="mt-3 space-y-3">
            {history.length === 0 && (
              <p className="text-body-sm text-on-surface-variant">No maintenance cycles yet.</p>
            )}
            {history.map((row) => {
              const rowStatus = STATUS_UI[row.status];
              return (
                <div
                  key={row.cycleId}
                  className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${rowStatus.iconBox}`}
                  >
                    <span className="material-symbols-outlined text-[20px]">receipt_long</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body-md font-semibold text-on-surface">
                      {new Date(row.year, row.month - 1).toLocaleDateString("en-IN", {
                        month: "long",
                        year: "numeric",
                      })}{" "}
                      · {formatAmount(row.amount)}
                    </p>
                    <p className="truncate text-label-sm text-on-surface-variant">
                      {row.paidOn ? `Paid on ${formatDate(row.paidOn)}${row.method ? ` · ${row.method}` : ""}` : `Due by ${formatDate(row.dueDate)}`}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-label-sm font-semibold ${rowStatus.pill}`}
                  >
                    {rowStatus.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal allowing admins to waive or apply late penalty on overdue payment */}
      {showPenaltyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface-container-lowest p-6 shadow-2xl border border-outline-variant">
            <div className="flex items-center gap-3 text-amber-700">
              <span className="material-symbols-outlined text-[28px]">warning</span>
              <h3 className="text-body-lg font-bold text-on-surface">Overdue Payment Penalty</h3>
            </div>
            <p className="mt-3 text-body-sm text-on-surface-variant">
              This house is overdue. A late penalty fine of <strong>{formatAmount(record?.cycle?.lateCharge)}</strong> applies for this maintenance period.
            </p>
            <p className="mt-2 text-body-sm font-semibold text-on-surface">
              Select how to record this cash payment:
            </p>

            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={() => payMutation.mutate({ waivePenalty: true })}
                className="w-full rounded-xl border border-emerald-600 bg-emerald-50/80 p-4 text-left hover:bg-emerald-100 transition-colors cursor-pointer"
              >
                <div className="font-bold text-emerald-900 text-body-sm">1. Record Without Penalty (Waive)</div>
                <div className="text-xs text-emerald-700 mt-1">
                  Charge base maintenance {formatAmount(record?.amount || record?.cycle?.amount)} only. Penalty fine is waived (₹0).
                </div>
              </button>

              <button
                type="button"
                onClick={() => payMutation.mutate({ waivePenalty: false })}
                className="w-full rounded-xl border border-primary bg-primary/10 p-4 text-left hover:bg-primary/20 transition-colors cursor-pointer"
              >
                <div className="font-bold text-primary text-body-sm">2. Record With Penalty</div>
                <div className="text-xs text-primary/80 mt-1">
                  Charge base {formatAmount(record?.amount || record?.cycle?.amount)} + penalty {formatAmount(record?.cycle?.lateCharge)} = <strong>{formatAmount((record?.amount || record?.cycle?.amount || 0) + (record?.cycle?.lateCharge || 0))}</strong>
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
