import { useEffect, useRef, useState } from "react";

/**
 * Reusable accessible confirmation modal supporting standard actions, destructive confirmations,
 * mandatory reason capture, and type-to-confirm text matching.
 *
 * Variants:
 * - Standard (`danger={false}`): Primary-colored confirm button.
 * - Destructive (`danger={true}`): Error-colored confirm button.
 * - Optional `requireReason` textarea (min 3 characters) and `matchText` case-insensitive input gate.
 *
 * Consumers: `AdminSocietyDetailPage`, `PendingApprovalsPage`, `AmenityBookingsPage`,
 * `ManageAmenitiesPage`, `CollectionDetailPage`, `ManageCollectionsPage`, `DocumentsPage`,
 * `FamilyMembersPage`, `AssignHouseModal`, `HouseDetailPage`, `ManageHousesPage`,
 * `MaintenanceCycleDetailPage`, `NoticesPage`, `NotificationsPage`, `PollHistoryPage`,
 * `PollsPage`, `SurveyDetailPage`.
 *
 * @param {object} props
 * @param {boolean} props.open - Controls modal visibility; resets internal inputs when false.
 * @param {string} props.title - Dialog heading and `aria-label`.
 * @param {string} [props.message] - Optional body text (preserves line breaks).
 * @param {string} [props.confirmLabel="Confirm"] - Primary button label.
 * @param {string} [props.cancelLabel="Cancel"] - Secondary dismiss button label.
 * @param {boolean} [props.danger=false] - Switches confirm button to destructive error styling.
 * @param {boolean} [props.requireReason=false] - Requires a trimmed reason of at least 3 characters.
 * @param {string} [props.reasonLabel="Reason"] - Label for the reason textarea.
 * @param {string} [props.reasonPlaceholder="Enter reason"] - Placeholder for the reason textarea.
 * @param {string} [props.matchText=""] - When non-empty, requires the user to type this text to enable confirmation.
 * @param {import("react").ReactNode} [props.matchLabel=""] - Custom label above the match input.
 * @param {boolean} [props.busy=false] - Disables dismissal and inputs while the action is in flight.
 * @param {string} [props.error=""] - External server/submission error message shown above actions.
 * @param {(reason?: string) => void} props.onConfirm - Invoked with trimmed reason (if required) or `undefined`.
 * @param {() => void} props.onClose - Invoked on backdrop click, Cancel button, or Escape key when not busy.
 */
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = false,
  requireReason = false,
  reasonLabel = "Reason",
  reasonPlaceholder = "Enter reason",
  matchText = "",
  matchLabel = "",
  busy = false,
  error = "",
  onConfirm,
  onClose,
}) {
  // Internal state for optional reason and type-to-confirm inputs, cleared whenever the dialog closes.
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [inputMatch, setInputMatch] = useState("");
  const dialogRef = useRef(null);

  // Reset form state on close; while open, listen for Escape to dismiss unless an action is busy.
  useEffect(() => {
    if (!open) {
      setReason("");
      setReasonError("");
      setInputMatch("");
      return;
    }
    const handleEscape = (event) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [open, busy, onClose]);

  if (!open) return null;

  // Case-insensitive match check for high-impact confirmation gates (e.g. typing a society name).
  const isMatchValid = !matchText || inputMatch.trim().toLowerCase() === matchText.trim().toLowerCase();

  // Validate match text and minimum reason length before forwarding the confirmation to the caller.
  const handleConfirm = () => {
    if (matchText && !isMatchValid) {
      return;
    }
    if (requireReason && reason.trim().length < 3) {
      setReasonError("Please provide a reason (min 3 characters)");
      return;
    }
    setReasonError("");
    onConfirm(requireReason ? reason.trim() : undefined);
  };

  const confirmClasses = danger
    ? "bg-error text-white hover:opacity-90 shadow-xs"
    : "bg-primary text-white hover:bg-primary-hover shadow-xs";

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity" onClick={busy ? undefined : onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative w-full max-w-md rounded-3xl border border-black/[0.08] bg-white p-6 shadow-apple-modal"
      >
        <h2 className="text-xl font-bold text-on-surface font-display">{title}</h2>
        {message && (
          <p className="mt-2 whitespace-pre-line text-body-sm text-on-surface-variant leading-relaxed">
            {message}
          </p>
        )}

        {/* Optional type-to-confirm gate input */}
        {matchText && (
          <div className="mt-4 space-y-1.5">
            <label
              htmlFor="confirm-dialog-match"
              className="block text-xs font-semibold text-on-surface"
            >
              {matchLabel || (
                <>
                  Please type <strong className="text-error font-mono">{matchText}</strong> to confirm:
                </>
              )}
            </label>
            <input
              id="confirm-dialog-match"
              type="text"
              value={inputMatch}
              onChange={(e) => setInputMatch(e.target.value)}
              placeholder={matchText}
              disabled={busy}
              className="w-full bg-white border border-black/[0.1] rounded-xl px-4 py-2.5 text-body-sm font-mono text-on-surface focus:outline-none focus:border-error focus:ring-4 focus:ring-error/10 transition-all disabled:opacity-60"
            />
          </div>
        )}

        {/* Optional required reason textarea with inline validation error */}
        {requireReason && (
          <div className="mt-4">
            <label
              htmlFor="confirm-dialog-reason"
              className="block text-xs font-semibold text-on-surface-variant mb-1"
            >
              {reasonLabel} <span className="text-error">*</span>
            </label>
            <textarea
              id="confirm-dialog-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder}
              disabled={busy}
              className="w-full bg-white border border-black/[0.1] rounded-xl px-4 py-2.5 text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all disabled:opacity-60"
            />
            {reasonError && (
              <p className="mt-1 text-xs text-error font-medium">{reasonError}</p>
            )}
          </div>
        )}

        {error && <p className="mt-3 text-xs text-error font-medium">{error}</p>}

        {/* Action buttons: cancel dismissal and primary/destructive confirm */}
        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-full border border-black/[0.1] bg-surface-container px-5 py-2.5 text-body-sm font-semibold text-on-surface transition-all hover:bg-surface-container-high cursor-pointer active:scale-95 disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={busy || (matchText && !isMatchValid)}
            className={`rounded-full px-5 py-2.5 text-body-sm font-semibold transition-all cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${confirmClasses}`}
          >
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}