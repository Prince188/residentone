/**
 * @file ManageHousesPage.js
 * Society housing directory page (`/houses`) displaying all units with occupancy
 * overview stats, status filter chips, debounced search, server-side pagination,
 * apartment wing/floor grouping, and Excel directory export.
 *
 * API & store usage:
 * - `useSocietyStore` supplies `activeSociety` and `activeMembership` (role + `assignedWings`).
 * - Queries: `["society-permissions", ...]`, `["house-cards", ...]` (paginated directory),
 *   and `["family-members", activeSociety?.id]` (bulk lookup mapped per unit card).
 * - Mutations: `updateUnit` and `deleteUnit`; Excel export downloads a blob from
 *   `GET /units/export-excel`.
 *
 * User flows:
 * - Click a `HouseCard` to open `AssignHouseModal` (view resident, assign/remove, invite).
 * - Trigger Edit or Delete from the modal to open `EditHouseModal` or `ConfirmDialog`.
 * - Wing admins are scoped to their assigned wing; unauthorized roles see a permission guard.
 */
import { useMemo, useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import useSocietyStore, {
  selectActiveMembership,
  selectActiveSociety,
} from "../../stores/society.store";
import { getHouseCards, updateUnit, deleteUnit, extractApiError } from "../../lib/houses";
import { getFamilyMembers } from "../../lib/familyMembers";
import AssignHouseModal from "./AssignHouseModal";
import EditHouseModal from "./EditHouseModal";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import api from "../../lib/api";
import { hasPermissionForMembership, isPureWingAdmin } from "../../lib/permissions";
import HouseCard from "../../components/cards/HouseCard";

// Filter chip definitions mapped to the `status` query parameter on `getHouseCards`.
const STATUS_FILTERS = [
  { id: "all", label: "All" },
  { id: "owner", label: "Owned" },
  { id: "renter", label: "Rented" },
  { id: "vacant", label: "Vacant" },
];

export default function ManageHousesPage() {
  const queryClient = useQueryClient();
  const activeSociety = useSocietyStore(selectActiveSociety);
  const activeMembership = useSocietyStore(selectActiveMembership);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [selectedHouse, setSelectedHouse] = useState(null);
  const [editingHouse, setEditingHouse] = useState(null);
  const [deletingHouse, setDeletingHouse] = useState(null);
  const [editError, setEditError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [exportModalVisible, setExportModalVisible] = useState(false);

  // Debounce search text by 300ms and reset back to page 1 whenever the query changes.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Persist unit metadata updates triggered from `EditHouseModal` and refresh cached counts.
  const updateMutation = useMutation({
    mutationFn: (data) => updateUnit(editingHouse?.id, data).then((r) => r.data.data),
    onSuccess: () => {
      setEditingHouse(null);
      setEditError("");
      queryClient.invalidateQueries({ queryKey: ["house-cards"] });
      queryClient.invalidateQueries({ queryKey: ["my-societies"] });
    },
    onError: (err) => setEditError(extractApiError(err, "Failed to update house")),
  });

  // Delete a unit after confirmation and invalidate society-level directory caches.
  const deleteMutation = useMutation({
    mutationFn: () => deleteUnit(deletingHouse?.id).then((r) => r.data.data),
    onSuccess: () => {
      setDeletingHouse(null);
      setDeleteError("");
      queryClient.invalidateQueries({ queryKey: ["house-cards"] });
      queryClient.invalidateQueries({ queryKey: ["my-societies"] });
    },
    onError: (err) => setDeleteError(extractApiError(err, "Failed to delete house")),
  });

  // Load role-permission matrix for the active society (cached for 5 minutes).
  const permissionsQuery = useQuery({
    queryKey: ["society-permissions", activeSociety?.id],
    queryFn: async () => (await api.get("/societies/permissions")).data.data,
    enabled: Boolean(activeSociety),
    staleTime: 1000 * 60 * 5,
  });
  const canManageHouses = hasPermissionForMembership(activeMembership, "manage_houses", permissionsQuery.data);

  // Scope queries for pure wing admins to their assigned wing; society admins leave it undefined.
  const isWingAdmin = isPureWingAdmin(activeMembership);
  const assignedWings = activeMembership?.assignedWings || [];
  const wingParam = isWingAdmin && assignedWings.length > 0 ? assignedWings[0] : undefined;

  // Paginated directory query returning the current page of units, society-wide status counts,
  // and pagination metadata. Refetching on focus/mount is disabled to reduce unnecessary requests.
  const housesQuery = useQuery({
    queryKey: [
      "house-cards",
      activeSociety?.id,
      wingParam,
      statusFilter,
      debouncedSearch,
      page,
    ],
    queryFn: async () => {
      const res = await getHouseCards({
        params: {
          page,
          limit: 20,
          wing: wingParam,
          status: statusFilter !== "all" ? statusFilter : undefined,
          search: debouncedSearch.trim() || undefined,
        },
      });
      return {
        items: res.data?.data || [],
        counts: res.data?.counts || { all: 0, owner: 0, renter: 0, vacant: 0 },
        pagination: res.data?.pagination || { page: 1, totalPages: 1, totalCount: 0, hasNextPage: false, hasPrevPage: false },
      };
    },
    enabled: Boolean(activeSociety && canManageHouses),
    staleTime: 1000 * 60 * 3,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });

  const houses = useMemo(() => housesQuery.data?.items || [], [housesQuery.data?.items]);
  const counts = housesQuery.data?.counts || { all: 0, owner: 0, renter: 0, vacant: 0 };
  const pagination = housesQuery.data?.pagination || { page: 1, totalPages: 1, totalCount: 0, hasNextPage: false, hasPrevPage: false };

  // Fetch all family members for the society once and index them by unit ID (or active
  // resident ID fallback) so every `HouseCard` can show its household count without N+1 calls.
  const familyQuery = useQuery({
    queryKey: ["family-members", activeSociety?.id],
    queryFn: async () => (await getFamilyMembers({ all: true, scope: "society" })).data.data,
    enabled: Boolean(activeSociety && canManageHouses),
    staleTime: 1000 * 60 * 3,
  });
  const familyByHouse = useMemo(() => {
    const map = {};
    const familyMembersList = familyQuery.data || [];
    houses.forEach((house) => {
      const activeResidentId = house.tenant?.id || house.owner?.id || null;
      map[String(house.id)] = familyMembersList.filter(
        (m) =>
          String(m.unitId?._id || m.unitId) === String(house.id) ||
          (activeResidentId && String(m.addedBy?._id || m.addedBy) === String(activeResidentId))
      );
    });
    return map;
  }, [houses, familyQuery.data]);

  const filtered = houses;

  const [isExporting, setIsExporting] = useState(false);

  // Downloads an `.xlsx` directory snapshot filtered by `all`, `owner`, or `renter`.
  // Creates a temporary object URL and synthetic anchor click to trigger browser download.
  const handleExportExcel = async (filterType) => {
    try {
      setIsExporting(true);
      const res = await api.get("/units/export-excel", {
        responseType: "blob",
        params: { filter: filterType },
      });
      const safeSocietyName = (activeSociety?.name || "Society").replace(/[^a-zA-Z0-9_-]/g, "_");
      const filename = `${safeSocietyName}_Houses_Directory_${filterType}_${new Date().toISOString().slice(0, 10)}.xlsx`;

      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      setExportModalVisible(false);
    } catch (e) {
      alert("Failed to download Excel directory.");
    } finally {
      setIsExporting(false);
    }
  };


  // Apartment detection: wings exist via block field
  const isApartmentStructure = useMemo(() => {
    if (activeSociety?.societyType === "row_house") return false;
    // show wing grouping only if at least one house has block (wing) defined
    return houses.some((h) => Boolean(h.block));
  }, [houses, activeSociety]);

  // Group the current page of units into sorted Wing → Floor → House buckets for apartment
  // layouts. Ground floor ("G") sorts first, followed by numeric floors and alphanumeric labels.
  const groupedWings = useMemo(() => {
    if (!isApartmentStructure) return null;
    const wingMap = {};
    filtered.forEach((h) => {
      const wing = (h.block || "General").trim() || "General";
      const floor = (h.floor || "1").trim() || "1";
      if (!wingMap[wing]) wingMap[wing] = {};
      if (!wingMap[wing][floor]) wingMap[wing][floor] = [];
      wingMap[wing][floor].push(h);
    });
    let wingKeys = Object.keys(wingMap);
    const hasRealWing = wingKeys.some((w) => w !== "General");
    if (hasRealWing) wingKeys = wingKeys.filter((w) => w !== "General");
    const sortedWings = wingKeys.sort((a, b) => a.localeCompare(b));
    return sortedWings.map((wing) => {
      const floorsObj = wingMap[wing];
      const sortedFloors = Object.keys(floorsObj).sort((a, b) => {
        if (a === "G" && b !== "G") return -1;
        if (b === "G" && a !== "G") return 1;
        const na = Number(a);
        const nb = Number(b);
        if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
        return String(a).localeCompare(String(b));
      });
      const floorGroups = sortedFloors.map((floor) => {
        const list = floorsObj[floor].slice().sort((x, y) => String(x.label).localeCompare(String(y.label), undefined, { numeric: true }));
        return { floor, houses: list };
      });
      const totalWing = floorGroups.reduce((sum, g) => sum + g.houses.length, 0);
      return { wing, floorGroups, totalWing };
    });
  }, [filtered, isApartmentStructure]);

  // Permission guard: block access if the active membership lacks `manage_houses`.
  if (!canManageHouses) {
    return (
      <div className="mx-auto max-w-6xl">
        <div className="rounded-xl border border-outline-variant bg-surface-container-low p-10 text-center">
          <span className="material-symbols-outlined text-error text-[40px]">lock</span>
          <h1 className="mt-3 text-headline-sm text-on-surface">No permission</h1>
          <p className="mt-1 text-body-md text-on-surface-variant">
            You don’t have permission to manage houses. Ask your Society Admin to grant you <strong>Manage Houses</strong> permission.
          </p>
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

  // Derived occupancy totals and percentage shown in the top summary KPI cards.
  const totalOwned = counts.owner ?? 0;
  const totalRented = counts.renter ?? 0;
  const totalVacant = counts.vacant ?? 0;
  const totalUnits = counts.all ?? 0;
  const occupancyPercent = totalUnits > 0 ? Math.round(((totalOwned + totalRented) / totalUnits) * 100) : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Top Header */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to="/dashboard"
            className="mb-1.5 inline-flex items-center gap-1 text-label-md text-on-surface-variant no-underline hover:text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            Dashboard
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="page-title">Manage Houses & Units</h1>
            <span className="rounded-full bg-primary/10 px-3 py-0.5 text-label-sm font-bold text-primary">
              {totalUnits} Total Units
            </span>
          </div>
          <p className="page-subtitle mt-0.5">
            {activeSociety?.name} · {isWingAdmin ? `Assigned to Wing ${(activeMembership.assignedWings || []).join(", ")}` : "Society-wide housing directory & resident assignments"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExportModalVisible(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600/30 bg-emerald-50 px-3.5 py-2 text-label-md font-semibold text-emerald-800 hover:bg-emerald-100/70 hover:border-emerald-600/50 transition-colors shadow-xs cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-emerald-700">table_view</span>
            Export Excel
          </button>
          <Link
            to="/my-unit"
            className="inline-flex items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2 text-label-md font-semibold text-on-surface hover:border-primary hover:text-primary transition-colors shadow-xs"
          >
            <span className="material-symbols-outlined text-[18px] text-primary">home_work</span>
            My Residence
          </Link>
        </div>
      </section>

      {/* Occupancy Overview Stats */}
      {totalUnits > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-xs">
            <div className="flex items-center justify-between text-outline">
              <span className="text-[11px] font-bold uppercase tracking-wider">Total Units</span>
              <span className="material-symbols-outlined text-[20px] text-primary">domain</span>
            </div>
            <p className="mt-2 text-headline-sm font-black text-on-surface">{totalUnits}</p>
            <div className="mt-1 flex items-center justify-between text-[11px] text-on-surface-variant">
              <span>{occupancyPercent}% Occupied</span>
              <span className="h-1.5 w-16 overflow-hidden rounded-full bg-surface-container-high">
                <span className="block h-full bg-primary" style={{ width: `${occupancyPercent}%` }} />
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 shadow-xs">
            <div className="flex items-center justify-between text-emerald-800">
              <span className="text-[11px] font-bold uppercase tracking-wider">Owned</span>
              <span className="material-symbols-outlined text-[20px] text-emerald-600">verified</span>
            </div>
            <p className="mt-2 text-headline-sm font-black text-emerald-950">{totalOwned}</p>
            <p className="mt-1 text-[11px] font-medium text-emerald-800">Owner residing</p>
          </div>

          <div className="rounded-2xl border border-sky-200/80 bg-sky-50/40 p-4 shadow-xs">
            <div className="flex items-center justify-between text-sky-800">
              <span className="text-[11px] font-bold uppercase tracking-wider">Rented</span>
              <span className="material-symbols-outlined text-[20px] text-sky-600">key</span>
            </div>
            <p className="mt-2 text-headline-sm font-black text-sky-950">{totalRented}</p>
            <p className="mt-1 text-[11px] font-medium text-sky-800">Active tenants</p>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-zinc-50/60 p-4 shadow-xs">
            <div className="flex items-center justify-between text-zinc-700">
              <span className="text-[11px] font-bold uppercase tracking-wider">Vacant</span>
              <span className="material-symbols-outlined text-[20px] text-zinc-500">home_work</span>
            </div>
            <p className="mt-2 text-headline-sm font-black text-zinc-900">{totalVacant}</p>
            <p className="mt-1 text-[11px] font-medium text-zinc-600">Ready for assignment</p>
          </div>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest p-3 shadow-xs">
        {/* Status Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {STATUS_FILTERS.map((filter) => {
            const isActive = statusFilter === filter.id;
            const count =
              filter.id === "all"
                ? totalUnits
                : filter.id === "owner"
                ? totalOwned
                : filter.id === "renter"
                ? totalRented
                : totalVacant;

            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => {
                  setStatusFilter(filter.id);
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-label-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? "bg-primary text-on-primary shadow-xs"
                    : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high"
                }`}
              >
                <span>{filter.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    isActive ? "bg-white/20 text-white" : "bg-surface-container text-outline"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Bar */}
        <div className="relative min-w-[260px] sm:w-80">
          <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-outline">
            search
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search house, resident or vehicle..."
            className="w-full rounded-xl border border-outline-variant bg-surface-container-low/60 py-2 pl-9 pr-8 text-body-sm text-on-surface placeholder:text-outline focus:border-primary focus:bg-surface-container-lowest focus:outline-none focus:ring-1 focus:ring-primary transition-all"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setPage(1);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          )}
        </div>
      </div>

      {/* Query error and loading skeleton states */}
      {housesQuery.isError && (
        <div className="rounded-xl border border-outline-variant bg-surface-container-low p-6 text-center text-body-md text-error">
          {extractApiError(housesQuery.error, "Failed to load houses.")}
        </div>
      )}

      {housesQuery.isLoading && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 15 }).map((_, i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-xl bg-surface-container-high"
            />
          ))}
        </div>
      )}

      {/* Main directory: grouped by Wing/Floor for apartments, or flat grid for row houses */}
      {housesQuery.isSuccess && (
        <>
          {houses.length === 0 ? (
            <div className="rounded-xl border border-outline-variant bg-surface-container-low p-10 text-center text-body-md text-on-surface-variant">
              No houses found for this society.
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-outline-variant bg-surface-container-low p-10 text-center text-body-md text-on-surface-variant">
              No houses match your search or filter.
            </div>
          ) : isApartmentStructure ? (
            <div className="space-y-6">
              {groupedWings.map(({ wing, floorGroups, totalWing }) => (
                <div key={wing} className="rounded-2xl border border-outline-variant/30 bg-white shadow-sm overflow-hidden">
                  <div className="flex items-center gap-3 px-4 sm:px-5 py-3 bg-surface-container-low border-b border-outline-variant/20">
                    <span className="w-9 h-9 rounded-xl bg-primary text-on-primary flex items-center justify-center font-bold text-title-sm shrink-0">{wing}</span>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-title-sm font-bold text-on-surface leading-none">Wing {wing}</h3>
                      <p className="text-body-sm text-on-surface-variant">{totalWing} houses • {floorGroups.length} floors</p>
                    </div>
                    <span className="hidden sm:inline-flex items-center gap-1 text-label-sm font-semibold text-on-surface-variant bg-surface-container rounded-full px-3 py-1">{totalWing} units</span>
                  </div>
                  <div className="p-4 sm:p-5 space-y-5">
                    {floorGroups.map(({ floor, houses }) => (
                      <div key={floor}>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="inline-flex items-center gap-1 bg-surface-container text-on-surface-variant rounded-full px-2.5 py-1 text-label-sm font-bold tracking-widest uppercase">
                            <span className="material-symbols-outlined text-[14px]">layers</span>
                            Floor {floor}
                          </span>
                          <span className="text-body-sm text-outline">{houses.length} houses</span>
                          <span className="flex-1 h-px bg-outline-variant/30 ml-2" />
                        </div>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4">
                          {houses.map((house) => (
                            <HouseCard
                              key={house.id}
                              house={house}
                              familyMembers={familyByHouse[String(house.id)] || []}
                              onClick={() => setSelectedHouse(house)}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {filtered.map((house) => (
                <HouseCard
                  key={house.id}
                  house={house}
                  familyMembers={familyByHouse[String(house.id)] || []}
                  onClick={() => setSelectedHouse(house)}
                />
              ))}
            </div>
          )}

          {/* Server-side pagination controls */}
          {pagination.totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-outline-variant/40 pt-4 mt-6">
              <p className="text-body-sm text-on-surface-variant">
                Showing {Math.min((pagination.page - 1) * pagination.limit + 1, pagination.totalCount)} to{" "}
                {Math.min(pagination.page * pagination.limit, pagination.totalCount)} of{" "}
                <span className="font-semibold text-on-surface">{pagination.totalCount}</span> houses
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!pagination.hasPrevPage}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-label-md font-semibold text-on-surface disabled:opacity-40 hover:bg-surface-container-low cursor-pointer transition-colors"
                >
                  Previous
                </button>
                <span className="text-label-md font-medium text-on-surface">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-label-md font-semibold text-on-surface disabled:opacity-40 hover:bg-surface-container-low cursor-pointer transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modals for resident assignment/view, unit metadata editing, and deletion confirmation */}
      {selectedHouse && (
        <AssignHouseModal
          key={selectedHouse.id}
          house={selectedHouse}
          onClose={() => setSelectedHouse(null)}
          onEditHouse={(house) => {
            setSelectedHouse(null);
            setEditError("");
            setEditingHouse(house);
          }}
          onDeleteHouse={(house) => {
            setSelectedHouse(null);
            setDeleteError("");
            setDeletingHouse(house);
          }}
        />
      )}

      {editingHouse && (
        <EditHouseModal
          key={editingHouse.id}
          house={editingHouse}
          open={Boolean(editingHouse)}
          onClose={() => {
            setEditingHouse(null);
            setEditError("");
          }}
          onSave={(data) => updateMutation.mutate(data)}
          isSaving={updateMutation.isPending}
          error={editError}
        />
      )}

      {deletingHouse && (
        <ConfirmDialog
          open={Boolean(deletingHouse)}
          title={`Delete House ${deletingHouse?.label}?`}
          message={`Are you sure you want to delete House ${deletingHouse?.label}? Any resident associations with this unit will be unlinked.`}
          confirmLabel="Delete House"
          danger
          busy={deleteMutation.isPending}
          error={deleteError}
          onConfirm={() => deleteMutation.mutate()}
          onClose={() => {
            setDeletingHouse(null);
            setDeleteError("");
          }}
        />
      )}

      {/* Export Filter Modal */}
      {exportModalVisible && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 shadow-xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-outline-variant/60 pb-4">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[24px] text-emerald-700">table_view</span>
                <h3 className="text-title-md font-bold text-on-surface">Download Excel</h3>
              </div>
              <button
                type="button"
                onClick={() => setExportModalVisible(false)}
                className="rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container-high transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <p className="mt-3 text-body-sm text-on-surface-variant">
              Choose which units you want to export. Exports cover all units across every page — not just the page you're viewing. The spreadsheet includes flat numbers, resident details, phone numbers, vehicles, and registered family members.
            </p>

            <div className="mt-5 space-y-3">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleExportExcel("all")}
                className="flex w-full items-center justify-between rounded-xl border border-outline-variant/80 bg-surface-container-low/40 p-3.5 text-left hover:border-emerald-600 hover:bg-emerald-50/50 transition-all cursor-pointer group disabled:opacity-50"
              >
                <div>
                  <p className="text-body-md font-bold text-on-surface group-hover:text-emerald-800">All Houses ({totalUnits})</p>
                  <p className="text-body-xs text-on-surface-variant">Complete society housing directory including vacant units</p>
                </div>
                <span className="material-symbols-outlined text-[20px] text-outline group-hover:text-emerald-700">
                  {isExporting ? "hourglass_top" : "download"}
                </span>
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleExportExcel("owner")}
                className="flex w-full items-center justify-between rounded-xl border border-outline-variant/80 bg-surface-container-low/40 p-3.5 text-left hover:border-emerald-600 hover:bg-emerald-50/50 transition-all cursor-pointer group disabled:opacity-50"
              >
                <div>
                  <p className="text-body-md font-bold text-on-surface group-hover:text-emerald-800">Owners Only ({totalOwned})</p>
                  <p className="text-body-xs text-on-surface-variant">Export houses occupied by verified resident owners</p>
                </div>
                <span className="material-symbols-outlined text-[20px] text-outline group-hover:text-emerald-700">
                  {isExporting ? "hourglass_top" : "download"}
                </span>
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleExportExcel("renter")}
                className="flex w-full items-center justify-between rounded-xl border border-outline-variant/80 bg-surface-container-low/40 p-3.5 text-left hover:border-emerald-600 hover:bg-emerald-50/50 transition-all cursor-pointer group disabled:opacity-50"
              >
                <div>
                  <p className="text-body-md font-bold text-on-surface group-hover:text-emerald-800">Renters / Tenants ({totalRented})</p>
                  <p className="text-body-xs text-on-surface-variant">Export units occupied by registered active tenants</p>
                </div>
                <span className="material-symbols-outlined text-[20px] text-outline group-hover:text-emerald-700">
                  {isExporting ? "hourglass_top" : "download"}
                </span>
              </button>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setExportModalVisible(false)}
                className="rounded-xl border border-outline-variant px-4 py-2 text-label-md font-semibold text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer"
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
