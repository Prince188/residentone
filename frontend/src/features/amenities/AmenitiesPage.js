/**
 * @file AmenitiesPage.js
 * @description Resident-facing amenities directory and booking workflow for
 * browsing society facilities (free or paid, hourly slot or whole-day mode),
 * inspecting live availability, and completing instant or Cashfree online
 * bookings (with an admin-only offline cash recording option).
 *
 * Route: /amenities (requires active society context)
 * API & store usage:
 *   - `useSocietyStore` (`selectActiveSociety`, `selectActiveMembership`)
 *   - `GET /societies/permissions` — resolves `manage_amenities` permission
 *   - `getAmenities`, `getSlots`, `bookAmenity` (free/cash), `createAmenityOrder`,
 *     and `verifyAmenityPayment` (mock or Cashfree gateway checkout).
 *   - `openCashfreeCheckout` from `../../lib/cashfree` for online payments.
 *
 * Primary user flows:
 *   1. Select an amenity card and pick a date (Today, Tomorrow, or date input).
 *   2. For free amenities, click a slot (or Whole Day CTA) to confirm instantly.
 *   3. For paid amenities, pick a slot and choose Cashfree online payment (shows
 *      base charge + 2% + GST gateway fee) or office cash instructions/admin entry.
 */
import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import useSocietyStore, { selectActiveSociety, selectActiveMembership } from "../../stores/society.store";
import {
  getAmenities,
  getSlots,
  bookAmenity,
  createAmenityOrder,
  verifyAmenityPayment,
  extractApiError,
  getAmenityMeta,
} from "../../lib/amenities";
import { openCashfreeCheckout } from "../../lib/cashfree";
import { deriveBankApprovalState, getSocietyBankStatus } from "../../lib/societies";
import api from "../../lib/api";
import { hasPermissionForMembership } from "../../lib/permissions";

// Renders a single hourly time-slot card with remaining capacity badge and
// state-aware styling for full, selected (paid flow), and available slots.
function SlotButton({ slot, onBook, disabled, isChosen, isPaidAmenity }) {
  const isWholeDay = slot.slot === "full_day";
  const display = isWholeDay ? "Whole Day" : slot.slot;
  const isFull = slot.isFull || slot.available <= 0;

  return (
    <button
      type="button"
      onClick={() => onBook(slot.slot)}
      disabled={disabled || isFull}
      className={`group relative flex flex-col justify-between overflow-hidden rounded-xl border p-3.5 text-left transition-all ${
        isFull
          ? "border-outline-variant/60 bg-surface-container-low/60 text-outline cursor-not-allowed opacity-60"
          : isChosen
          ? "border-primary bg-primary/10 ring-2 ring-primary shadow-xs cursor-pointer"
          : "border-outline-variant bg-surface-container-lowest hover:border-primary hover:bg-primary/5 hover:shadow-xs cursor-pointer"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-body-sm font-bold text-on-surface">
          {display}
        </span>
        <span
          className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold ${
            isFull
              ? "bg-zinc-200 text-zinc-600"
              : slot.available <= 1
              ? "bg-amber-100 text-amber-800"
              : "bg-emerald-100 text-emerald-800"
          }`}
        >
          {isFull ? "Booked" : `${slot.available}/${slot.capacity} left`}
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between text-[12px] text-outline">
        <span className="flex items-center gap-1">
          <span className="material-symbols-outlined text-[14px]">
            {isWholeDay ? "calendar_month" : "schedule"}
          </span>
          {isFull ? "Unavailable" : isPaidAmenity ? (isChosen ? "Selected" : "Pay & Book") : "Instant Book"}
        </span>
        <span className="font-semibold text-primary group-hover:underline">
          {!isFull && (isChosen ? "Selected ✓" : "Select →")}
        </span>
      </div>
    </button>
  );
}

// Selectable amenity card displaying category accent stripe, fee badge,
// booking mode (whole day vs slot count), icon, and short description.
function AmenityCard({ amenity, isSelected, onSelect }) {
  const meta = getAmenityMeta(amenity.name, amenity.type);
  const isWholeDay = amenity.bookingMode === "full_day";

  return (
    <div
      onClick={() => onSelect(amenity)}
      className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-5 transition-all duration-200 cursor-pointer ${
        isSelected
          ? "border-primary bg-primary-fixed/20 shadow-md ring-2 ring-primary"
          : "border-outline-variant bg-surface-container-lowest hover:-translate-y-0.5 hover:shadow-md hover:border-primary/50"
      }`}
    >
      {/* Category Stripe */}
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${meta.stripe}`} />

      <div>
        {/* Top Badges */}
        <div className="flex items-center justify-between gap-2 pl-1">
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-label-sm font-semibold ${meta.pricePill}`}>
            <span className="material-symbols-outlined text-[13px]">payments</span>
            {amenity.type === "paid" ? `₹${amenity.price}${isWholeDay ? "/day" : "/slot"}` : "Free"}
          </span>

          <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-high px-2.5 py-0.5 text-label-sm font-medium text-on-surface-variant">
            <span className="material-symbols-outlined text-[13px]">
              {isWholeDay ? "event" : "schedule"}
            </span>
            {isWholeDay ? "Whole Day" : `${amenity.slots?.length || 0} Slots`}
          </span>
        </div>

        {/* Icon & Name */}
        <div className="mt-4 flex items-start gap-3.5 pl-1">
          <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-transform group-hover:scale-105 ${meta.iconBg}`}>
            <span className="material-symbols-outlined text-[26px]">{meta.icon}</span>
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-1 text-title-md font-bold text-on-surface">
              {amenity.name}
            </h3>
            <p className="mt-1 line-clamp-2 text-body-sm text-on-surface-variant">
              {amenity.description || "Community facility available for booking by residents."}
            </p>
          </div>
        </div>
      </div>

      {/* Footer CTA */}
      <div className="mt-4 flex items-center justify-between border-t border-outline-variant/60 pt-3.5 pl-1">
        <span className="text-[12px] font-medium text-outline flex items-center gap-1">
          <span className="material-symbols-outlined text-[14px]">info</span>
          {isWholeDay ? "Day-wise reservation" : "Hourly slot reservation"}
        </span>

        <span className={`inline-flex items-center gap-1 text-label-sm font-bold ${isSelected ? "text-primary" : "text-primary group-hover:underline"}`}>
          {isSelected ? "Booking Open" : "Book Slots →"}
        </span>
      </div>
    </div>
  );
}

export default function AmenitiesPage() {
  const activeSociety = useSocietyStore(selectActiveSociety);
  const membership = useSocietyStore(selectActiveMembership);
  const queryClient = useQueryClient();

  // Resolve society role permissions to toggle admin links and cash recording.
  const permissionsQuery = useQuery({
    queryKey: ["society-permissions", activeSociety?.id],
    queryFn: async () => (await api.get("/societies/permissions")).data.data,
    enabled: Boolean(activeSociety),
  });
  const canManage = hasPermissionForMembership(membership, "manage_amenities", permissionsQuery.data);
  const canManageBank =
    ["society_admin", "super_admin"].includes(membership?.role) ||
    hasPermissionForMembership(membership, "manage_bank_details", permissionsQuery.data);

  const bankStatusQuery = useQuery({
    queryKey: ["society-bank-status", activeSociety?.id],
    queryFn: async () => (await getSocietyBankStatus(false)).data.data,
    enabled: Boolean(activeSociety),
    staleTime: 30000,
  });
  const bankApproval = deriveBankApprovalState(bankStatusQuery.data || activeSociety);
  const isOnlineEnabled = bankStatusQuery.isSuccess || activeSociety ? bankApproval.isOnlinePaymentEnabled : true;

  const [selected, setSelected] = useState(null);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [chosenSlot, setChosenSlot] = useState(null);
  const [feeInfo, setFeeInfo] = useState(null);
  const [verifyingOnline, setVerifyingOnline] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Fetch all configured amenities for the active society.
  const listQuery = useQuery({
    queryKey: ["amenities", activeSociety?.id],
    queryFn: async () => (await getAmenities()).data.data,
    enabled: Boolean(activeSociety),
  });

  const amenities = useMemo(() => listQuery.data || [], [listQuery.data]);

  // Default select first amenity when loaded if none selected
  useMemo(() => {
    if (!selected && amenities.length > 0) {
      setSelected(amenities[0]);
    }
  }, [amenities, selected]);

  // Fetch live slot or whole-day availability for the selected amenity and date.
  const slotsQuery = useQuery({
    queryKey: ["amenity-slots", selected?.id, date],
    queryFn: async () => (await getSlots(selected.id, date)).data.data,
    enabled: Boolean(selected && date),
  });

  // Direct booking mutation used for free amenities and admin-recorded cash
  // bookings on paid amenities. Invalidates slot availability and user history.
  const bookMut = useMutation({
    mutationFn: ({ amenityId, payload }) => bookAmenity(amenityId, payload).then((r) => r.data.data),
    onSuccess: () => {
      setMsg("Booking confirmed successfully! You can view it in your history.");
      setErr("");
      setChosenSlot(null);
      setFeeInfo(null);
      queryClient.invalidateQueries({ queryKey: ["amenity-slots"] });
      queryClient.invalidateQueries({ queryKey: ["amenity-my-bookings"] });
      setTimeout(() => setMsg(""), 4000);
    },
    onError: (e) => {
      setErr(extractApiError(e, "Booking failed. Please check your society dues or try another slot."));
      setMsg("");
    },
  });

  // Paid online booking flow: creates a payment order on the backend, then
  // either completes mock verification immediately or opens the Cashfree
  // checkout SDK modal and verifies the payment on success callback.
  const payOnlineMut = useMutation({
    mutationFn: ({ amenityId, payload }) => createAmenityOrder(amenityId, payload).then((r) => r.data.data),
    onSuccess: async (order, variables) => {
      setFeeInfo(order);
      setErr("");
      const amenityId = variables.amenityId;

      if (order.isMock) {
        setVerifyingOnline(true);
        try {
          await verifyAmenityPayment(amenityId, {
            orderId: order.id,
            paymentId: `pay_mock_${Date.now()}`,
            signature: `sig_mock_${Date.now()}`,
          });
          setMsg(`Payment successful (mock) — ₹${order.total} paid. Booking confirmed!`);
          setChosenSlot(null);
          setFeeInfo(null);
          queryClient.invalidateQueries({ queryKey: ["amenity-slots"] });
          queryClient.invalidateQueries({ queryKey: ["amenity-my-bookings"] });
        } catch (e) {
          setErr(extractApiError(e, "Mock payment verification failed."));
        } finally {
          setVerifyingOnline(false);
        }
        return;
      }

      if (order.paymentSessionId) {
        try {
          await openCashfreeCheckout({
            paymentSessionId: order.paymentSessionId,
            mode: order.env || "sandbox",
            onSuccess: async () => {
              setVerifyingOnline(true);
              try {
                await verifyAmenityPayment(amenityId, {
                  orderId: order.id,
                  cfOrderId: order.cfOrderId,
                });
                setMsg(`Payment successful — ₹${order.total} paid. Booking confirmed!`);
                setChosenSlot(null);
                setFeeInfo(null);
                queryClient.invalidateQueries({ queryKey: ["amenity-slots"] });
                queryClient.invalidateQueries({ queryKey: ["amenity-my-bookings"] });
              } catch (e) {
                setErr(extractApiError(e, "Payment could not be verified yet. Please check My Bookings."));
              } finally {
                setVerifyingOnline(false);
              }
            },
            onFailure: (failure) => {
              setErr(failure?.message || "Payment cancelled or failed.");
            },
          });
        } catch (e) {
          setErr(e?.message || "Failed to launch Cashfree checkout.");
        }
        return;
      }

      setErr("Online payment session could not be initialized.");
    },
    onError: (e) => {
      setErr(extractApiError(e, "Failed to initiate online payment."));
      setMsg("");
    },
  });

  const minDate = new Date().toISOString().slice(0, 10);

  // Quick date jump helpers
  // Sets the booking date relative to today (0 = Today, 1 = Tomorrow) and
  // clears any previously chosen slot or cached gateway fee breakdown.
  const handleSetQuickDate = (offsetDays) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    setDate(d.toISOString().slice(0, 10));
    setChosenSlot(null);
    setFeeInfo(null);
  };

  // Derived pricing breakdown: falls back to an estimated 2% + 18% GST fee
  // until the backend order response returns exact `feeInfo` amounts.
  const selectedMeta = selected ? getAmenityMeta(selected.name, selected.type) : null;
  const isSelectedWholeDay = selected?.bookingMode === "full_day";
  const isPaidSelected = selected?.type === "paid" && Number(selected?.price) > 0;
  const basePrice = Number(selected?.price) || 0;
  const gatewayFee = feeInfo?.fee ?? Math.ceil(basePrice * 0.02 * 1.18);
  const totalPayable = feeInfo?.total ?? basePrice + gatewayFee;
  const isBusy = bookMut.isPending || payOnlineMut.isPending || verifyingOnline;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            to="/dashboard"
            className="mb-1 inline-flex items-center gap-1 text-label-md text-on-surface-variant no-underline hover:text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span> Dashboard
          </Link>
          <h1 className="page-title flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[28px]">sports_tennis</span>
            Amenities & Facilities
          </h1>
          <p className="page-subtitle">
            {activeSociety ? `${activeSociety.name} · ` : ""}
            Explore society club facilities and reserve time slots.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/amenities/history"
            className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-2 text-label-md font-semibold text-on-surface no-underline hover:bg-surface-container-high transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-primary">history</span>
            My Bookings
          </Link>
          {canManage && (
            <>
              <Link
                to="/amenities/bookings"
                className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-2 text-label-md font-semibold text-on-surface no-underline hover:bg-surface-container-high transition-colors"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">event_note</span>
                All Bookings
              </Link>
              <Link
                to="/amenities/manage"
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-label-md font-semibold text-on-primary no-underline hover:opacity-90 shadow-sm transition-opacity"
              >
                <span className="material-symbols-outlined text-[18px]">settings</span>
                Manage
              </Link>
            </>
          )}
        </div>
      </section>

      {/* Notifications */}
      {msg && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200/60 px-4 py-3 text-body-sm font-medium text-emerald-800 shadow-xs">
          <span className="material-symbols-outlined text-[18px] text-emerald-600">check_circle</span>
          {msg}
        </div>
      )}
      {err && (
        <div className="flex items-center gap-2 rounded-xl bg-error-container/50 border border-error/30 px-4 py-3 text-body-sm font-medium text-on-error-container">
          <span className="material-symbols-outlined text-[18px] text-error">error</span>
          {err}
        </div>
      )}

      {/* Loading Skeletons */}
      {listQuery.isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-surface-container-high" />
          ))}
        </div>
      )}

      {/* Empty State */}
      {listQuery.isSuccess && amenities.length === 0 && (
        <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest p-10 text-center shadow-xs">
          <span className="material-symbols-outlined text-[48px] text-outline">sports_tennis</span>
          <h3 className="mt-3 text-title-md font-semibold text-on-surface">No amenities configured</h3>
          <p className="mt-1 text-body-sm text-on-surface-variant max-w-md mx-auto">
            Your society administration has not added any bookable facilities yet.
          </p>
          {canManage && (
            <Link
              to="/amenities/manage"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-label-md font-semibold text-on-primary no-underline hover:opacity-90 shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]">add</span> Add First Amenity
            </Link>
          )}
        </div>
      )}

      {/* Amenities Grid */}
      {amenities.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-title-sm font-semibold text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-primary">grid_view</span>
              Select an Amenity ({amenities.length})
            </h2>
            <span className="text-label-sm text-outline">Click an amenity to pick a date & time</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {amenities.map((a) => (
              <AmenityCard
                key={a.id}
                amenity={a}
                isSelected={selected?.id === a.id}
                onSelect={(item) => {
                  setSelected(item);
                  setChosenSlot(null);
                  setFeeInfo(null);
                  setErr("");
                  setMsg("");
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Selected Amenity Booking Section: date picker, slot/whole-day selector, and payment panel */}
      {selected && (
        <section className="relative overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:p-6 shadow-sm space-y-5">
          <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-2 ${selectedMeta?.stripe || "bg-primary"}`} />

          {/* Header of Booking Panel */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pl-1 border-b border-outline-variant/60 pb-4">
            <div className="flex items-center gap-3">
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${selectedMeta?.iconBg}`}>
                <span className="material-symbols-outlined text-[26px]">{selectedMeta?.icon}</span>
              </span>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-title-md font-bold text-on-surface">
                    Book {selected.name}
                  </h2>
                  <span className={`rounded-full px-2.5 py-0.5 text-label-sm font-semibold ${selectedMeta?.pricePill}`}>
                    {selected.type === "paid" ? `₹${selected.price}${isSelectedWholeDay ? "/day" : "/slot"}` : "Free"}
                  </span>
                </div>
                <p className="text-[12px] text-outline mt-0.5">
                  {isSelectedWholeDay ? "Whole-day exclusive reservation" : `Choose from available hourly slots`}
                </p>
              </div>
            </div>

            {/* Date Picker & Quick Buttons */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSetQuickDate(0)}
                  className={`rounded-full px-3 py-1 text-label-sm font-semibold border transition-colors cursor-pointer ${
                    date === minDate
                      ? "bg-primary text-on-primary border-primary shadow-xs"
                      : "bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:bg-surface-container-low"
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => handleSetQuickDate(1)}
                  className="rounded-full px-3 py-1 text-label-sm font-semibold border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low transition-colors cursor-pointer"
                >
                  Tomorrow
                </button>
              </div>
              <input
                type="date"
                value={date}
                min={minDate}
                onChange={(e) => {
                  setDate(e.target.value);
                  setChosenSlot(null);
                  setFeeInfo(null);
                }}
                className="rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-1.5 text-body-sm font-semibold text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          {/* Slots View: renders whole-day summary panel or hourly slot button grid */}
          <div className="pl-1">
            {isSelectedWholeDay ? (
              <div className="mt-2">
                {slotsQuery.isLoading ? (
                  <div className="h-28 animate-pulse rounded-2xl bg-surface-container-high" />
                ) : (
                  (() => {
                    const s = slotsQuery.data?.[0];
                    const isFull = s?.isFull || (s && s.available <= 0);
                    return (
                      <div className="rounded-2xl border border-outline-variant/80 bg-surface-container-low/40 p-6 text-center space-y-3">
                        <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                          <span className="material-symbols-outlined text-[32px]">event_available</span>
                        </div>
                        <div>
                          <h3 className="text-title-md font-bold text-on-surface">
                            Whole Day Reservation for {new Date(date).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                          </h3>
                          <p className="mt-1 text-body-sm text-on-surface-variant">
                            {isFull
                              ? "This facility is fully booked on this date. Please pick another date."
                              : `Entire venue is reserved for your event · ${selected.type === "paid" ? `₹${selected.price} per day` : "Free of charge"}`}
                          </p>
                        </div>

                        {!isPaidSelected && (
                          <div className="pt-2">
                            <button
                              type="button"
                              onClick={() => bookMut.mutate({ amenityId: selected.id, payload: { date, slot: "full_day" } })}
                              disabled={isBusy || isFull}
                              className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-3 text-label-md font-bold text-on-primary hover:opacity-90 disabled:opacity-50 transition-opacity shadow-sm cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[20px]">
                                {isBusy ? "hourglass_top" : "event"}
                              </span>
                              {isBusy ? "Reserving..." : isFull ? "Fully Booked" : "Book Whole Day (Free)"}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-label-md font-semibold text-on-surface flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-primary">schedule</span>
                    Available Time Slots for {new Date(date).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
                  </h3>
                  <span className="text-[12px] text-outline">
                    {isPaidSelected ? "Select a slot to choose payment method" : "Click any slot to book"}
                  </span>
                </div>

                {slotsQuery.isLoading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div key={i} className="h-20 animate-pulse rounded-xl bg-surface-container-high" />
                    ))}
                  </div>
                ) : (slotsQuery.data || []).length === 0 ? (
                  <div className="rounded-xl border border-dashed border-outline-variant p-6 text-center text-body-sm text-on-surface-variant">
                    No time slots configured for this amenity.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {slotsQuery.data?.map((s) => (
                      <SlotButton
                        key={s.slot}
                        slot={s}
                        isPaidAmenity={isPaidSelected}
                        isChosen={isPaidSelected && chosenSlot === s.slot}
                        disabled={isBusy}
                        onBook={(slot) => {
                          if (isPaidSelected) {
                            setChosenSlot(slot);
                            setFeeInfo(null);
                            setErr("");
                          } else {
                            bookMut.mutate({ amenityId: selected.id, payload: { date, slot } });
                          }
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Payment Method Panel for Paid Amenities: Cashfree online fee breakdown vs office cash option */}
            {isPaidSelected && (() => {
              const targetSlot = isSelectedWholeDay ? "full_day" : chosenSlot;
              const wholeDaySlot = slotsQuery.data?.[0];
              const wholeDayFull = isSelectedWholeDay && (wholeDaySlot?.isFull || (wholeDaySlot && wholeDaySlot.available <= 0));
              if (!targetSlot || wholeDayFull) return null;

              return (
                <div className="mt-5 rounded-2xl border border-outline-variant bg-surface-container-low/50 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/60 pb-3">
                    <div>
                      <h3 className="text-body-md font-bold text-on-surface flex items-center gap-2">
                        <span className="material-symbols-outlined text-primary text-[20px]">payments</span>
                        Choose Payment Method
                      </h3>
                      <p className="text-label-sm text-on-surface-variant mt-0.5">
                        {selected.name} · {date} · {targetSlot === "full_day" ? "Whole Day" : targetSlot}
                      </p>
                    </div>
                    {!isSelectedWholeDay && (
                      <button
                        type="button"
                        onClick={() => {
                          setChosenSlot(null);
                          setFeeInfo(null);
                        }}
                        className="text-label-sm font-semibold text-outline hover:text-on-surface cursor-pointer"
                      >
                        Change slot
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Online Payment (Cashfree) */}
                    <div className="rounded-xl border-2 border-primary bg-primary/5 p-4 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-primary text-[20px]">credit_card</span>
                          <p className="text-body-md font-semibold text-on-surface">Pay Online (UPI / Cards / Net Banking)</p>
                          <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-on-primary">
                            Instant
                          </span>
                        </div>
                        <div className="mt-3 space-y-1 rounded-lg bg-white p-3 text-body-sm">
                          <div className="flex justify-between">
                            <span className="text-on-surface-variant">Amenity charge</span>
                            <span className="font-semibold text-on-surface">₹{basePrice.toLocaleString("en-IN")}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-on-surface-variant">Gateway fee (2% + GST)</span>
                            <span className="font-semibold text-on-surface">+₹{gatewayFee.toLocaleString("en-IN")}</span>
                          </div>
                          <div className="flex justify-between border-t border-outline-variant pt-2 font-bold">
                            <span>Total you pay</span>
                            <span className="text-primary">₹{totalPayable.toLocaleString("en-IN")}</span>
                          </div>
                        </div>
                        <p className="mt-2 text-label-sm text-on-surface-variant">
                          Society gets full ₹{basePrice.toLocaleString("en-IN")} — Cashfree keeps fee. Slot confirms immediately.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!isOnlineEnabled || isBusy}
                        onClick={() =>
                          payOnlineMut.mutate({
                            amenityId: selected.id,
                            payload: { date, slot: targetSlot },
                          })
                        }
                        className="mt-3 w-full rounded-full bg-primary px-4 py-2.5 text-label-md font-semibold text-on-primary hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {!isOnlineEnabled
                          ? "Online Payment Unavailable"
                          : payOnlineMut.isPending
                          ? "Creating order..."
                          : verifyingOnline
                          ? "Verifying payment..."
                          : `Pay ₹${totalPayable.toLocaleString("en-IN")} Online (Cashfree)`}
                      </button>
                      {!isOnlineEnabled && (
                        <div className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-label-sm text-amber-900">
                          {bankApproval.state === "NOT_CONFIGURED"
                            ? "Online payments are paused until society bank details are added."
                            : bankApproval.state === "REJECTED"
                            ? "Online payments are paused until Cashfree bank verification is fixed."
                            : "Online payments are paused while Cashfree verifies society bank details."}{" "}
                          {canManageBank ? (
                            <Link to="/society/bank-details" className="font-bold text-primary underline">
                              Check Bank Details
                            </Link>
                          ) : (
                            "Please pay cash at the society office."
                          )}
                        </div>
                      )}
                    </div>

                    {/* Pay Cash at Office */}
                    <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-on-surface-variant text-[20px]">storefront</span>
                          <p className="text-body-md font-semibold text-on-surface">Pay Cash at Office</p>
                          <span className="ml-auto rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                            No fee
                          </span>
                        </div>
                        <p className="mt-2 text-body-sm text-on-surface-variant">
                          Pay <span className="font-semibold text-on-surface">₹{basePrice.toLocaleString("en-IN")} only</span> cash at the society office. No gateway fee.
                        </p>
                        <div className="mt-3 rounded-lg bg-amber-50 p-3 text-label-sm text-amber-800">
                          <span className="font-semibold">Save ₹{gatewayFee.toLocaleString("en-IN")}</span> by paying cash — admin will record your booking at the office.
                        </div>
                      </div>
                      {canManage ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            if (
                              window.confirm(
                                `Record offline cash booking of ₹${basePrice.toLocaleString("en-IN")} for ${selected.name} (${date}, ${
                                  targetSlot === "full_day" ? "Whole Day" : targetSlot
                                })?`
                              )
                            ) {
                              bookMut.mutate({
                                amenityId: selected.id,
                                payload: { date, slot: targetSlot, paymentMethod: "cash" },
                              });
                            }
                          }}
                          className="mt-3 w-full rounded-full bg-emerald-700 px-4 py-2.5 text-label-md font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                        >
                          {bookMut.isPending ? "Recording Cash Booking..." : "Record Cash Booking (Admin)"}
                        </button>
                      ) : (
                        <div className="mt-3 rounded-full border border-outline-variant bg-surface-container-low py-2 text-center text-label-sm font-medium text-on-surface-variant">
                          Visit society office to book with cash
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>
      )}
    </div>
  );
}
