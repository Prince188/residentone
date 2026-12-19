import { SOCIETY_STATUS_LABELS } from "../../lib/societies";

/**
 * Pill badge rendering a society lifecycle status with semantic tint colors and localized label.
 *
 * Variants (`status`): `"pending"`, `"active"`, `"rejected"`, `"suspended"`, `"archived"`,
 * plus a neutral fallback style and raw-status label for any unrecognized value.
 * Consumers: `AdminSocietiesPage`, `AdminSocietyDetailPage`, `PendingApprovalsPage`.
 *
 * @param {object} props
 * @param {string} props.status - Society status key looked up in `STATUS_STYLES` and `SOCIETY_STATUS_LABELS`.
 */

// Maps society status keys to Tailwind background, text, and border utility classes.
const STATUS_STYLES = {
  pending: "bg-amber-50 text-amber-800 border border-amber-200/80",
  active: "bg-emerald-50 text-emerald-800 border border-emerald-200/80",
  rejected: "bg-rose-50 text-rose-800 border border-rose-200/80",
  suspended: "bg-slate-100 text-slate-700 border border-slate-200",
  archived: "bg-surface-container-high text-on-surface-muted border border-black/[0.06]",
};

export default function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
        STATUS_STYLES[status] || "bg-surface-container text-on-surface-variant border border-black/[0.04]"
      }`}
    >
      {SOCIETY_STATUS_LABELS[status] || status}
    </span>
  );
}