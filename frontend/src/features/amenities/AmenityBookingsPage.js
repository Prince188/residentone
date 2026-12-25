/**
 * @file AmenityBookingsPage.js
 * @description Admin/authorized-member management console for viewing all
 * society amenity booking records, filtering by amenity/status/date/search,
 * viewing payment receipts, cancelling bookings to free slots, and exporting
 * filtered records to an Excel (`.xlsx`) report.
 *
 * Route: /amenities/bookings (guarded by `manage_amenities` permission)
 * API & store usage:
 *   - `useSocietyStore` (`selectActiveSociety`, `selectActiveMembership`)
 *   - `GET /societies/permissions` — permission check for `manage_amenities`
 *   - `getAmenities`, `getAllBookings`, `cancelBooking`, `getBookingReceipt`,
 *     and `exportAmenityBookingsExcel` (returns binary `.xlsx` stream).
 *
 * Primary user flows:
 *   1. Filter bookings server-side (amenity, status, from/to date) and client-side
 *      via text search (resident, phone, flat, receipt, slot, amenity).
 *   2. View KPI totals computed from the filtered bookings list.
 *   3. Open `AmenityReceiptModal` for any booking or cancel booked slots.
 *   4. Download Excel report via `ExcelDateRangeModal`.
 */
import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import useSocietyStore, {
  selectActiveSociety,
  selectActiveMembership,
} from "../../stores/society.store";
import {
  getAmenities,
  getAllBookings,
  cancelBooking,
  getBookingReceipt,
  exportAmenityBookingsExcel,
  extractApiError,
  getAmenityMeta,
} from "../../lib/amenities";
import api from "../../lib/api";
import { hasPermissionForMembership } from "../../lib/permissions";
import ExcelDateRangeModal from "../../components/ui/ExcelDateRangeModal";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import AmenityReceiptModal from "../../components/amenities/AmenityReceiptModal";

// Prepends "Flat " unless the label already starts with "House" or "Flat".
function formatUnitLabel(label) {
  if (!label) return "";
  return /^(house|flat)\b/i.test(label) ? label : `Flat ${label}`;
}

export default function AmenityBookingsPage() {
  const activeSociety = useSocietyStore(selectActiveSociety);
  const membership = useSocietyStore(selectActiveMembership);
  const queryClient = useQueryClient();
  const societyId = activeSociety?.id || activeSociety?._id;

  // Load society role permissions before enabling booking queries or rendering UI.
  const permissionsQuery = useQuery({
    queryKey: ["society-permissions", societyId],
    queryFn: async () => (await api.get("/societies/permissions")).data.data,
    enabled: Boolean(societyId),
  });
  const canManageAmenities = hasPermissionForMembership(
    membership,
    "manage_amenities",
    permissionsQuery.data
  );

  const [search, setSearch] = useState("");
  const [selectedAmenity, setSelectedAmenity] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [cancellingBooking, setCancellingBooking] = useState(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState("");
  const [receiptData, setReceiptData] = useState(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Load amenity catalog for the dropdown filter (only when permitted).
  const amenitiesQuery = useQuery({
    queryKey: ["amenities", societyId],
    queryFn: async () => (await getAmenities()).data.data,
    enabled: Boolean(societyId) && canManageAmenities,
  });

  // Load society booking records matching server-side amenity, status, and date filters.
  const bookingsQuery = useQuery({
    queryKey: ["amenity-all-bookings", societyId, selectedAmenity, selectedStatus, fromDate, toDate],
    queryFn: async () => {
      const params = {};
      if (selectedAmenity !== "all") params.amenityId = selectedAmenity;
      if (selectedStatus !== "all") params.status = selectedStatus;
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;
      return (await getAllBookings(params)).data.data;
    },
    enabled: Boolean(societyId) && canManageAmenities,
  });

  // Cancels a resident's booking, frees the slot, and refreshes all related caches.
  const cancelMut = useMutation({
    mutationFn: (bookingId) => cancelBooking(bookingId).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["amenity-all-bookings"] });
      queryClient.invalidateQueries({ queryKey: ["amenity-my-bookings"] });
      queryClient.invalidateQueries({ queryKey: ["amenity-slots"] });
      setCancellingBooking(null);
      setStatusMsg("Booking cancelled and slot released.");
      setTimeout(() => setStatusMsg(""), 3500);
    },
    onError: (e) => {
      setErrorMsg(extractApiError(e, "Failed to cancel booking"));
      setTimeout(() => setErrorMsg(""), 4000);
    },
  });

  const amenities = amenitiesQuery.data || [];
  const bookings = useMemo(() => bookingsQuery.data || [], [bookingsQuery.data]);

  // Client-side substring filter over amenity name, resident, phone, unit,
  // receipt number, and slot string on top of the server-filtered dataset.
  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return bookings;
    return bookings.filter((b) => {
      const amenityName = String(b.amenityId?.name || "").toLowerCase();
      const residentName = String(b.residentName || b.userId?.name || "").toLowerCase();
      const phone = String(b.residentPhone || b.userId?.phone || "").toLowerCase();
      const unitLabel = String(b.unitLabel || "").toLowerCase();
      const receiptNo = String(b.receiptNo || "").toLowerCase();
      const slot = String(b.slot || "").toLowerCase();
      return (
        amenityName.includes(q) ||
        residentName.includes(q) ||
        phone.includes(q) ||
        unitLabel.includes(q) ||
        receiptNo.includes(q) ||
        slot.includes(q)
      );
    });
  }, [bookings, search]);

  // Summary KPIs derived from the currently visible `filteredBookings` list.
  const stats = useMemo(() => {
    const total = filteredBookings.length;
    const booked = filteredBookings.filter((b) => b.status === "booked").length;
    const cancelled = filteredBookings.filter((b) => b.status === "cancelled").length;
    const revenue = filteredBookings
      .filter((b) => b.status === "booked")
      .reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
    return { total, booked, cancelled, revenue };
  }, [filteredBookings]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    selectedAmenity !== "all" ||
    selectedStatus !== "all" ||
    Boolean(fromDate) ||
    Boolean(toDate);

  const clearFilters = () => {
    setSearch("");
    setSelectedAmenity("all");
    setSelectedStatus("all");
    setFromDate("");
    setToDate("");
  };

  // Requests a binary `.xlsx` report from the backend using modal date bounds
  // plus active amenity/status filters, then triggers a browser file download.
  const handleExport = async ({ from, to } = {}) => {
    try {
      setExporting(true);
      const params = {};
      if (from) params.from = from;
      if (to) params.to = to;
      if (selectedAmenity !== "all") params.amenityId = selectedAmenity;
      if (selectedStatus !== "all") params.status = selectedStatus;

      const res = await exportAmenityBookingsExcel(params);
      const blob = new Blob([res.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      const dateTag =
        from && to
          ? `${from}_to_${to}`
          : from
          ? `from_${from}`
          : to
          ? `to_${to}`
          : new Date().toISOString().slice(0, 10);
      link.href = url;
      link.setAttribute("download", `Amenity_Bookings_${dateTag}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setExportOpen(false);
      setStatusMsg("Amenities booking Excel report downloaded successfully.");
      setTimeout(() => setStatusMsg(""), 3500);
    } catch (e) {
      setErrorMsg(extractApiError(e, "Failed to download amenities booking Excel"));
      setTimeout(() => setErrorMsg(""), 4000);
    } finally {
      setExporting(false);
    }
  };

  // Opens the receipt modal immediately with loading state and fetches the
  // itemized receipt document for the selected booking.
  const handleOpenReceipt = async (bookingId) => {
    setReceiptOpen(true);
    setReceiptLoading(true);
    setReceiptError("");
    setReceiptData(null);
    try {
      const res = await getBookingReceipt(bookingId);
      setReceiptData(res.data?.data || res.data);
    } catch (e) {
      setReceiptError(extractApiError(e, "Failed to load booking receipt."));
    } finally {
      setReceiptLoading(false);
    }
  };

  if (permissionsQuery.isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="h-28 animate-pulse rounded-2xl bg-surface-container-high" />
        <div className="h-48 animate-pulse rounded-2xl bg-surface-container-high" />
      </div>
    );
  }

  if (!canManageAmenities) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-outline-variant bg-surface-container-low p-10 text-center shadow-sm">
        <span className="material-symbols-outlined text-[48px] text-error">lock</span>
        <h2 className="mt-2 text-title-md font-bold text-on-surface">Access Restricted</h2>
        <p className="mt-1 text-body-md text-on-surface-variant">
          You don’t have permission to view society amenities bookings.
        </p>
        <p className="mt-1 text-body-sm text-outline">
          Contact your Society Admin to grant <strong>Manage Amenities</strong> permission.
        </p>
        <Link
          to="/dashboard"
          className="mt-4 inline-flex items-center gap-1 rounded-xl bg-primary px-4 py-2 text-label-md font-semibold text-on-primary no-underline hover:bg-primary/90"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 sm:space-y-6">
      {/* Alerts */}
      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-body-sm font-medium text-emerald-800">
          <span className="material-symbols-outlined text-[18px] text-emerald-600">check_circle</span>
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-error/30 bg-error-container px-4 py-3 text-body-sm font-medium text-on-error-container">
          <span className="material-symbols-outlined text-[18px] text-error">error</span>
          {errorMsg}
        </div>
      )}

      {/* Header */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to="/dashboard"
            className="mb-1.5 inline-flex items-center gap-1 text-label-md text-on-surface-variant no-underline hover:text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span> Dashboard
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <span className="material-symbols-outlined text-[24px]">event_note</span>
            </span>
            <div>
              <h1 className="page-title">Amenities Booking</h1>
              <p className="page-subtitle">
                {activeSociety?.name} · All society amenity booking records
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/amenities"
            className="inline-flex items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2 text-label-md font-semibold text-on-surface no-underline hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-[18px] text-primary">pool</span>
            Book Amenity
          </Link>
          <Link
            to="/amenities/manage"
            className="inline-flex items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2 text-label-md font-semibold text-on-surface no-underline hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-[18px] text-primary">settings</span>
            Manage Amenities
          </Link>
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            disabled={exporting}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-label-md font-semibold text-on-primary hover:bg-primary/90 shadow-sm cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            {exporting ? "Exporting..." : "Download Excel"}
          </button>
        </div>
      </section>

      {/* KPI Summary Cards */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-label-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Total Records
            </span>
            <span className="material-symbols-outlined rounded-xl bg-primary/10 p-2 text-[18px] text-primary">
              calendar_month
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-on-surface">{stats.total}</p>
        </div>

        <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-label-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Confirmed
            </span>
            <span className="material-symbols-outlined rounded-xl bg-emerald-50 p-2 text-[18px] text-emerald-700">
              check_circle
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{stats.booked}</p>
        </div>

        <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-label-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Cancelled
            </span>
            <span className="material-symbols-outlined rounded-xl bg-rose-50 p-2 text-[18px] text-rose-600">
              cancel
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-600">{stats.cancelled}</p>
        </div>

        <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-label-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Amount Collected
            </span>
            <span className="material-symbols-outlined rounded-xl bg-amber-50 p-2 text-[18px] text-amber-700">
              payments
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-on-surface">
            ₹{stats.revenue.toLocaleString("en-IN")}
          </p>
        </div>
      </section>

      {/* Filters & Search */}
      <section className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-[20px] text-on-surface-variant">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search resident, phone, flat, receipt, amenity..."
              className="w-full rounded-xl border border-outline-variant bg-surface py-2 pl-10 pr-4 text-body-sm text-on-surface focus:border-primary focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={selectedAmenity}
              onChange={(e) => setSelectedAmenity(e.target.value)}
              className="w-full rounded-xl border border-outline-variant bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="all">All Amenities</option>
              {amenities.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full rounded-xl border border-outline-variant bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="all">All Status</option>
              <option value="booked">Booked</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <input
              type="date"
              aria-label="From Date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              title="From Booking Date"
              className="w-full rounded-xl border border-outline-variant bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <input
              type="date"
              aria-label="To Date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              title="To Booking Date"
              className="w-full rounded-xl border border-outline-variant bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between text-label-sm text-on-surface-variant pt-1">
            <span>
              Showing <strong>{filteredBookings.length}</strong> filtered record(s)
              {fromDate || toDate ? ` (${fromDate || "Start"} to ${toDate || "Present"})` : ""}
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">filter_alt_off</span>
              Clear Filters
            </button>
          </div>
        )}
      </section>

      {/* Loading */}
      {bookingsQuery.isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-surface-container-high" />
          ))}
        </div>
      )}

      {/* Error */}
      {bookingsQuery.isError && (
        <div className="rounded-xl border border-error bg-error-container px-4 py-3 text-label-md text-on-error-container">
          {extractApiError(bookingsQuery.error, "Failed to load society booking records")}
        </div>
      )}

      {/* Empty */}
      {bookingsQuery.isSuccess && filteredBookings.length === 0 && (
        <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-low p-10 text-center">
          <span className="material-symbols-outlined text-[44px] text-outline">event_busy</span>
          <p className="mt-3 text-body-md font-semibold text-on-surface">
            No booking records found
          </p>
          <p className="mt-1 text-body-sm text-on-surface-variant">
            {hasActiveFilters
              ? "Try changing or clearing your search and date filters."
              : "No residents have booked any amenities in this society yet."}
          </p>
        </div>
      )}

      {/* Bookings List: per-record card showing status stripe, resident/unit pills, receipt trigger, and cancel action */}
      {bookingsQuery.isSuccess && filteredBookings.length > 0 && (
        <div className="space-y-3">
          {filteredBookings.map((b) => {
            const isBooked = b.status === "booked";
            const isWholeDay = b.slot === "full_day";
            const amenityName = b.amenityId?.name || "Amenity";
            const meta = getAmenityMeta(amenityName, b.amount > 0 ? "paid" : "free");
            const residentName = b.residentName || b.userId?.name || "Resident";
            const residentPhone = b.residentPhone || b.userId?.phone || "";
            const unitDisplay = formatUnitLabel(b.unitLabel);

            return (
              <article
                key={b._id}
                className={`group relative flex flex-col sm:flex-row sm:items-center gap-3 overflow-hidden rounded-xl border p-4 pl-5 transition-all hover:shadow-md ${
                  isBooked
                    ? "border-emerald-200 bg-surface-container-lowest hover:border-emerald-300"
                    : "border-outline-variant bg-surface-container-lowest opacity-85"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 w-1.5 ${
                    isBooked ? "bg-emerald-500" : "bg-zinc-300"
                  }`}
                />

                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${meta.iconBg}`}
                >
                  <span className="material-symbols-outlined text-[21px]">{meta.icon}</span>
                </span>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <h3 className="truncate text-body-md font-bold text-on-surface">
                        {amenityName}
                      </h3>
                      <span className="text-body-sm font-semibold text-primary">
                        · {residentName}
                      </span>
                      {residentPhone && (
                        <span className="text-label-sm text-on-surface-variant">
                          ({residentPhone})
                        </span>
                      )}
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-label-sm font-semibold ${
                        isBooked
                          ? "bg-emerald-600 text-white"
                          : "bg-zinc-100 text-zinc-600"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[13px]">
                        {isBooked ? "check_circle" : "cancel"}
                      </span>
                      {isBooked ? "Booked" : "Cancelled"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-high px-2.5 py-0.5 text-label-sm font-medium text-on-surface-variant">
                      <span className="material-symbols-outlined text-[13px]">calendar_today</span>
                      {b.date}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-label-sm font-semibold ${
                        isWholeDay
                          ? "bg-primary/10 text-primary"
                          : "bg-secondary-fixed text-on-secondary-fixed"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[13px]">
                        {isWholeDay ? "event" : "schedule"}
                      </span>
                      {isWholeDay ? "Whole Day" : b.slot}
                    </span>

                    {unitDisplay && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-high px-2.5 py-0.5 text-label-sm font-medium text-on-surface-variant">
                        <span className="material-symbols-outlined text-[13px]">home</span>
                        {unitDisplay}
                      </span>
                    )}

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-label-sm font-semibold ${
                        b.amount
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[13px]">payments</span>
                      {b.amount
                        ? `₹${Number(b.amount).toLocaleString("en-IN")}${b.method ? ` · ${b.method}` : ""}`
                        : "Free"}
                    </span>

                    {b.receiptNo && (
                      <span className="inline-flex items-center rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-label-sm text-on-surface-variant">
                        {b.receiptNo}
                      </span>
                    )}
                  </div>

                  <p className="flex items-center gap-1 text-label-sm text-outline">
                    <span className="material-symbols-outlined text-[12px]">schedule</span>
                    Booked on{" "}
                    {new Date(b.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenReceipt(b._id)}
                    className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 px-3.5 py-1.5 text-label-sm font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[15px]">receipt_long</span>
                    Receipt
                  </button>
                  {isBooked && (
                    <button
                      type="button"
                      onClick={() => setCancellingBooking(b)}
                      disabled={cancelMut.isPending}
                      className="rounded-full border border-outline-variant bg-surface-container-lowest px-3.5 py-1.5 text-label-sm font-semibold text-on-surface transition-colors hover:border-error hover:bg-error hover:text-on-error cursor-pointer disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Date Filter Excel Download Modal: exports server-side filtered `.xlsx` report */}
      <ExcelDateRangeModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        onExport={handleExport}
        isExporting={exporting}
        title="Export Amenities Booking Excel"
        subtitle="Download all society booking records or filter by From / To booking date"
        infoText={
          selectedAmenity !== "all" || selectedStatus !== "all"
            ? "Active Amenity and Status filters will also be applied to the downloaded Excel."
            : ""
        }
      />

      {/* Cancel Confirmation */}
      <ConfirmDialog
        open={Boolean(cancellingBooking)}
        title="Cancel Amenity Booking?"
        message={`Cancel ${cancellingBooking?.amenityId?.name || "Amenity"} booking for ${
          cancellingBooking?.residentName || cancellingBooking?.userId?.name || "this resident"
        } on ${cancellingBooking?.date || ""}? The slot will be freed.`}
        confirmLabel="Cancel Booking"
        danger
        busy={cancelMut.isPending}
        onConfirm={() => cancelMut.mutate(cancellingBooking?._id)}
        onClose={() => setCancellingBooking(null)}
      />

      <AmenityReceiptModal
        open={receiptOpen}
        receipt={receiptData}
        loading={receiptLoading}
        error={receiptError}
        onClose={() => setReceiptOpen(false)}
      />
    </div>
  );
}
