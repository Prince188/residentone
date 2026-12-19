import { Link } from "react-router-dom";

/**
 * Shared unit/house summary card supporting both resident directory and billing ledger layouts.
 *
 * Variants:
 * - `"directory"` (default): Shows occupancy status (`Owned`, `Rented`, `Vacant`), primary vehicle,
 *   family member count, pending invite badge, or an owner-only "Renters" quick-action button.
 * - `"billing"`: Shows payment status (`paid`, `late_paid`, `pending`, `overdue`, `closed`),
 *   INR-formatted charge amount, and an optional date line.
 *
 * Property types `plot`, `villa`, and `penthouse` receive distinct border/tint styling and badges.
 * Renders as a React Router `<Link>` when `to` is provided, or a `<div>` (with `role="button"` when
 * `onClick` is provided) otherwise.
 *
 * Consumers: `CollectionDetailPage`, `PayCollectionsPage`, `ManageHousesPage`, `MaintenancePage`,
 * `SocietyDuesPage`, `MyUnitPage`. (Note: `ManageWingPage` defines its own separate local `HouseCard`.)
 */

// Maps billing lifecycle statuses to display label, Material icon, pill colors, and hover border accent.
const BILLING_STATUS_CONFIG = {
  paid: {
    label: "Paid",
    icon: "check_circle",
    pill: "bg-emerald-100 text-emerald-800 border-emerald-200/80",
    border: "hover:border-emerald-400",
  },
  late_paid: {
    label: "Late Paid",
    icon: "check_circle",
    pill: "bg-teal-100 text-teal-800 border-teal-200/80",
    border: "hover:border-teal-400",
  },
  pending: {
    label: "Pending",
    icon: "schedule",
    pill: "bg-amber-100 text-amber-800 border-amber-200/80",
    border: "hover:border-amber-400",
  },
  overdue: {
    label: "Overdue",
    icon: "warning",
    pill: "bg-rose-100 text-rose-800 border-rose-200/80",
    border: "hover:border-rose-400",
  },
  closed: {
    label: "Closed",
    icon: "block",
    pill: "bg-zinc-100 text-zinc-700 border-zinc-200",
    border: "hover:border-outline",
  },
};

// Formats numeric amounts as Indian Rupee currency strings; returns null when amount is absent.
function formatCurrency(amount) {
  if (amount == null) return null;
  return `₹${Number(amount).toLocaleString("en-IN")}`;
}

/**
 * @param {object} props
 * @param {object} props.house - Unit record (label, block, floor, propertyType, occupancy flags, vehicles, resident info).
 * @param {"directory"|"billing"} [props.variant="directory"] - Controls status pill and footer layout.
 * @param {string} [props.to] - Optional route path; when set, wraps card content in a `<Link>`.
 * @param {() => void} [props.onClick] - Optional click handler used when `to` is not provided.
 * @param {string} [props.className=""] - Additional utility classes merged onto the card container.
 * @param {Array} [props.familyMembers=[]] - Directory variant: family member list used to show member count badge.
 * @param {boolean} [props.isOwner] - Directory variant: overrides derived ownership flag for the status badge and renters action.
 * @param {(house: object) => void} [props.onManageRenters] - Directory variant: enables the inline "Renters" button for owned units.
 * @param {"paid"|"late_paid"|"pending"|"overdue"|"closed"} [props.status="pending"] - Billing variant status key.
 * @param {number|null} [props.amount] - Billing variant amount in INR (renders "No charge" when null/undefined).
 * @param {string} [props.dateLine] - Billing variant optional due/paid date summary row.
 * @param {string} [props.subtitle] - Overrides the default resident attribution line in either variant.
 */
export default function HouseCard({
  house,
  variant = "directory", // "directory" | "billing"
  to,
  onClick,
  className = "",
  // Directory specific props
  familyMembers = [],
  isOwner: isOwnerProp,
  onManageRenters,
  // Billing specific props
  status = "pending",
  amount,
  dateLine,
  subtitle,
}) {
  // Derive occupancy flags from the unit payload; explicit `isOwnerProp` overrides the inferred owner state.
  const isRented = Boolean(house?.isRented || house?.isRenterOccupied);
  const isAssigned = Boolean(house?.isAssigned && !isRented);
  const isVacant = !house?.isAssigned && !isRented && !house?.isOccupied;
  const isOwner = isOwnerProp ?? isAssigned;

  // Directory status configuration
  const directoryStatusConfig = isRented
    ? {
        label: "Rented",
        icon: "key",
        pill: "bg-sky-100 text-sky-800 border-sky-200/80",
        border: "hover:border-sky-400",
      }
    : isOwner
    ? {
        label: "Owned",
        icon: "verified",
        pill: "bg-emerald-100 text-emerald-800 border-emerald-200/80",
        border: "hover:border-emerald-400",
      }
    : {
        label: "Vacant",
        icon: "home",
        pill: "bg-zinc-100 text-zinc-700 border-zinc-200",
        border: "hover:border-outline",
      };

  // Select active status configuration based on variant
  const activeStatusConfig =
    variant === "billing"
      ? BILLING_STATUS_CONFIG[status] || BILLING_STATUS_CONFIG.pending
      : directoryStatusConfig;

  // Resident name / attribution
  const residentName =
    house?.ownerName ||
    (house?.tenant || house?.owner)?.name ||
    house?.residentName ||
    null;

  // Vehicles list
  const vehicles = (house?.tenant || house?.owner)?.vehicles || house?.vehicles || [];

  // Normalize property type so the title prefix, wing/floor subtitle, and accent styling match unit kind.
  const propType = (house?.propertyType || "").toLowerCase();
  const isPlot = propType === "plot";
  const isVilla = propType === "villa";
  const isPenthouse = propType === "penthouse";
  const isShop = propType === "shop" || propType === "office";
  const isBungalow = propType === "bungalow" || propType === "duplex";

  const prefix = isPlot ? "Plot" : isVilla ? "Villa" : isPenthouse ? "Penthouse" : isShop ? "Shop" : isBungalow ? "Bungalow" : "House";

  // Card container classes with special Open Plot highlighting
  const plotExtraClasses = isPlot
    ? "border-dashed !border-emerald-500/80 !bg-emerald-50/30 hover:!border-emerald-600"
    : isVilla
    ? "!border-purple-200 !bg-purple-50/20"
    : isPenthouse
    ? "!border-amber-200 !bg-amber-50/20"
    : "";

  const cardClasses = `group flex flex-col justify-between rounded-2xl border border-outline-variant/70 bg-surface-container-lowest p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer no-underline min-h-[140px] ${activeStatusConfig.border} ${plotExtraClasses} ${className}`;

  const cardContent = (
    <>
      <div className="w-full">
        {/* Top Header Row: House Title/Floor & Status Badge */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <h4 className="text-title-md font-extrabold text-on-surface leading-tight truncate group-hover:text-primary transition-colors">
                {prefix} {house?.label || house?.unitNumber || "—"}
              </h4>
              {isPlot ? (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[9.5px] font-black tracking-wider text-emerald-800 border border-emerald-300 uppercase">
                  <span className="material-symbols-outlined text-[11px]">landscape</span>
                  Open Plot
                </span>
              ) : isVilla ? (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-purple-100 px-1.5 py-0.5 text-[9.5px] font-black tracking-wider text-purple-800 border border-purple-200 uppercase">
                  <span className="material-symbols-outlined text-[11px]">villa</span>
                  Villa
                </span>
              ) : isPenthouse ? (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-black tracking-wider text-amber-800 border border-amber-200 uppercase">
                  <span className="material-symbols-outlined text-[11px]">domain</span>
                  Penthouse
                </span>
              ) : null}
            </div>
            <span className="truncate text-[11px] font-semibold text-outline">
              {isPlot ? "Land Plot" : house?.block ? `Wing ${house.block}` : "General"}
              {!isPlot && house?.floor != null ? ` · Floor ${house.floor}` : ""}
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold shrink-0 ${activeStatusConfig.pill}`}
          >
            <span className="material-symbols-outlined text-[13px]">
              {activeStatusConfig.icon}
            </span>
            {activeStatusConfig.label}
          </span>
        </div>

        {/* Resident Attribution */}
        <p className="mt-2.5 truncate text-body-sm font-medium text-on-surface-variant flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[15px] text-outline">
            {isVacant && variant === "directory" ? "person_off" : "person"}
          </span>
          <span className="truncate">
            {subtitle || residentName || (isVacant ? "No resident assigned" : "Resident")}
          </span>
        </p>
      </div>

      {/* Footer Content */}
      <div className="w-full border-t border-outline-variant/40 pt-2.5 mt-3">
        {variant === "billing" ? (
          /* Billing Footer */
          <div className="flex flex-col gap-1 text-[11px] text-on-surface-variant">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 font-bold text-on-surface text-body-sm">
                <span className="material-symbols-outlined text-[15px] text-primary">
                  payments
                </span>
                {amount != null ? formatCurrency(amount) : "No charge"}
              </span>
            </div>

            {dateLine && (
              <div className="flex items-center gap-1 text-[11px] font-medium text-outline truncate">
                <span className="material-symbols-outlined shrink-0 text-[13px]">event</span>
                <span className="truncate">{dateLine}</span>
              </div>
            )}
          </div>
        ) : (
          /* Directory Footer */
          <div className="flex items-center justify-between gap-1 text-[11px] text-on-surface-variant">
            <span className="flex items-center gap-1.5 truncate">
              <span className="material-symbols-outlined text-[14px] text-outline">
                directions_car
              </span>
              {vehicles.length > 0 ? (
                <span className="truncate font-mono font-bold text-on-surface">
                  {vehicles[0]}
                  {vehicles.length > 1 ? ` +${vehicles.length - 1}` : ""}
                </span>
              ) : (
                <span className="text-outline/70">No vehicle</span>
              )}
            </span>

            {/* Right-hand status chip: occupancy, pending invite, or renter-management action */}
            <span className="shrink-0">
              {familyMembers.length > 0 ? (
                <span className="inline-flex items-center gap-1 font-bold text-primary">
                  <span className="material-symbols-outlined text-[13px]">group</span>
                  {familyMembers.length}
                </span>
              ) : house?.hasPendingInvite && isVacant ? (
                <span className="inline-flex items-center gap-0.5 font-bold text-amber-800 bg-amber-100/70 px-1.5 py-0.5 rounded-md">
                  <span className="material-symbols-outlined text-[12px]">send</span>
                  Invited
                </span>
              ) : isOwner && onManageRenters ? (
                <button
                  type="button"
                  onClick={(e) => {
                    // Stop propagation so clicking "Renters" does not trigger the card's own navigation/click handler.
                    e.stopPropagation();
                    onManageRenters(house);
                  }}
                  className="inline-flex items-center gap-1 font-bold text-primary hover:underline cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[12px]">key</span>
                  Renters
                </button>
              ) : null}
            </span>
          </div>
        )}
      </div>
    </>
  );

  // Render as a router Link when `to` is supplied; otherwise render a div that acts as a button when clickable.
  if (to) {
    return (
      <Link to={to} className={cardClasses}>
        {cardContent}
      </Link>
    );
  }

  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      className={cardClasses}
    >
      {cardContent}
    </div>
  );
}
