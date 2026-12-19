/* eslint-disable */
/**
 * VehiclesPage
 *
 * Read-only directory of resident vehicles registered across houses in the
 * active society, with search by plate number, house label, resident name,
 * or phone number.
 *
 * Route: /vehicles (no URL params).
 * Store: `useSocietyStore` (active society/membership) and `useAuthStore` (global role).
 * API: `getHouseCards()` (vehicles are read from each unit's tenant or owner).
 *
 * User flows:
 * - Deduplicates vehicles so a resident with multiple houses appears once per plate.
 * - Masks resident phone numbers for non-privileged users while showing full numbers
 *   to society admins, security guards, and platform/super admins.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import useSocietyStore, { selectActiveSociety, selectActiveMembership } from "../../stores/society.store";
import useAuthStore from "../../stores/auth.store";
import { getHouseCards, extractApiError } from "../../lib/houses";

/**
 * Masks the middle digits of a phone number for privacy when viewed by
 * non-privileged residents, keeping the optional country prefix, first 2, and
 * last 3 digits visible.
 */
function maskPhone(phone) {
  if (!phone) return "";
  const str = String(phone).trim();
  const digitsOnly = str.replace(/\D/g, "");
  if (digitsOnly.length < 10) return "••••••••••";
  const last3 = digitsOnly.slice(-3);
  const first2 = digitsOnly.slice(-10, -8);
  const prefix = str.startsWith("+") ? str.split(" ")[0] || "+91" : "";
  return `${prefix ? prefix + " " : ""}${first2}*** ***${last3}`;
}

export default function VehiclesPage() {
  const activeSociety = useSocietyStore(selectActiveSociety);
  const activeMembership = useSocietyStore(selectActiveMembership);
  const authUser = useAuthStore((s) => s.user);
  const [search, setSearch] = useState("");

  // Only admins and security guards can view unmasked resident phone numbers.
  const isPrivileged =
    authUser?.role === "super_admin" ||
    authUser?.role === "platform_admin" ||
    activeMembership?.role === "society_admin" ||
    activeMembership?.role === "security_guard" ||
    (activeMembership?.additionalRoles || []).includes("society_admin") ||
    (activeMembership?.additionalRoles || []).includes("security_guard");

  // Fetch all house cards for the society; vehicle plates live on each unit's resident.
  const housesQuery = useQuery({
    queryKey: ["house-cards", activeSociety?.id],
    queryFn: async () => (await getHouseCards()).data.data,
    enabled: Boolean(activeSociety),
  });

  const houses = housesQuery.data || [];

  const vehicleEntries = useMemo(() => {
    // Group by unique resident (resident ID or phone) + vehicle plate
    // so if a resident owns/rents multiple houses, they only show ONE card per vehicle with all their house numbers
    const map = new Map();

    houses.forEach((h) => {
      const resident = h.tenant || h.owner;
      if (!resident) return;
      const residentId = resident.id || resident.phone || resident.name;
      const residentVehicles = resident.vehicles || [];

      residentVehicles.forEach((v) => {
        const plate = String(v).trim().toUpperCase();
        if (!plate) return;
        const groupKey = `${residentId}-${plate}`;

        if (!map.has(groupKey)) {
          map.set(groupKey, {
            key: groupKey,
            houseLabels: [h.label],
            ownerName: resident.name,
            phone: resident.phone,
            vehicle: plate,
            statuses: [h.isRented ? "Rented" : h.isAssigned ? "Owned" : "Vacant"],
          });
        } else {
          const existing = map.get(groupKey);
          if (!existing.houseLabels.includes(h.label)) {
            existing.houseLabels.push(h.label);
          }
          const currentStatus = h.isRented ? "Rented" : h.isAssigned ? "Owned" : "Vacant";
          if (!existing.statuses.includes(currentStatus)) {
            existing.statuses.push(currentStatus);
          }
        }
      });
    });

    return Array.from(map.values()).map((e) => ({
      ...e,
      houseLabel: e.houseLabels.join(", "),
      status: e.statuses.includes("Owned") && e.statuses.includes("Rented")
        ? "Owned & Rented"
        : e.statuses[0] || "Owned",
    }));
  }, [houses]);

  // Case-insensitive lookup across plate, house labels, resident name, and phone.
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return vehicleEntries;
    return vehicleEntries.filter(
      (e) =>
        e.vehicle.toLowerCase().includes(q) ||
        e.houseLabels.some((lbl) => String(lbl).toLowerCase().includes(q)) ||
        (e.ownerName || "").toLowerCase().includes(q) ||
        (e.phone || "").includes(q)
    );
  }, [vehicleEntries, search]);

  return (
    <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">
      {/* Page Header: back link, title, and total registered vehicle count */}
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            to="/dashboard"
            className="mb-1 inline-flex items-center gap-1 text-label-md text-on-surface-variant no-underline hover:text-primary"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            Dashboard
          </Link>
          <h1 className="page-title flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">directions_car</span>
            Vehicles
          </h1>
          <p className="page-subtitle">
            {activeSociety ? `${activeSociety.name} · ` : ""}
            {housesQuery.isLoading
              ? "Loading vehicles..."
              : `${vehicleEntries.length} vehicle${vehicleEntries.length === 1 ? "" : "s"} registered`}
          </p>
        </div>
      </section>

      {/* Search Bar: filter cards by plate, house, owner, or phone */}
      <div className="relative max-w-md">
        <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-outline">
          search
        </span>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search vehicle no., house, owner or phone..."
          className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest py-2 pl-9 pr-4 text-body-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        />
      </div>

      {/* Query error and loading skeleton states */}
      {housesQuery.isError && (
        <div className="rounded-xl border border-outline-variant bg-surface-container-low p-6 text-center text-body-md text-error">
          {extractApiError(housesQuery.error, "Failed to load vehicles.")}
        </div>
      )}

      {housesQuery.isLoading && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-surface-container-high" />
          ))}
        </div>
      )}

      {/* Vehicle Grid: empty states or responsive cards with masked/unmasked phone numbers */}
      {housesQuery.isSuccess && (
        <>
          {vehicleEntries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-10 text-center">
              <span className="material-symbols-outlined text-[40px] text-on-surface-variant">directions_car</span>
              <p className="mt-3 text-body-md font-semibold text-on-surface">No vehicles registered yet</p>
              <p className="mt-1 text-body-sm text-on-surface-variant">
                Assign a house with vehicle details to see it here.
              </p>
              <Link to="/houses" className="mt-4 inline-block text-label-md text-primary hover:underline">
                Go to Manage Houses →
              </Link>
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-outline-variant bg-surface-container-low p-10 text-center text-body-md text-on-surface-variant">
              No vehicles match “{search.trim()}”.
            </div>
          ) : (
            <>
              <p className="text-label-sm text-on-surface-variant">
                Showing {filtered.length} of {vehicleEntries.length}
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((e) => (
                  <div
                    key={e.key}
                    className="group rounded-xl border border-outline-variant bg-surface-container-lowest p-4 transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-on-primary">
                          <span className="material-symbols-outlined text-[20px]">home</span>
                        </span>
                        <p className="text-headline-sm font-bold leading-none text-on-surface">
                          {e.houseLabels.length > 1 ? "Houses " : "House "}
                          {e.houseLabel}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-label-sm font-semibold ${
                          e.status === "Owned"
                            ? "bg-primary-fixed text-on-primary-fixed"
                            : "bg-secondary-fixed text-on-secondary-fixed"
                        }`}
                      >
                        {e.status}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary-fixed text-primary">
                        {e.ownerName?.[0]?.toUpperCase() || "?"}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-body-lg font-bold leading-tight text-on-surface">
                          {e.ownerName}
                        </p>
                        <p className="flex items-center gap-1 truncate text-label-sm text-on-surface-variant">
                          <span className="material-symbols-outlined text-[14px]">call</span>
                          <span>
                            {e.phone
                              ? isPrivileged
                                ? e.phone
                                : maskPhone(e.phone)
                              : "No phone"}
                          </span>
                          {!isPrivileged && e.phone && (
                            <span className="rounded bg-surface-container-high px-1 py-0.5 text-[10px] font-semibold text-outline shrink-0 ml-1">
                              Protected
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2">
                      <span className="material-symbols-outlined text-[18px] text-primary">directions_car</span>
                      <span className="font-mono text-body-sm font-bold tracking-widest text-on-surface">
                        {e.vehicle}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
