/**
 * Persisted Zustand store for active society selection and membership context.
 *
 * Responsibilities:
 * - Holds the authenticated user's society memberships (`societies`) and tracks
 *   which society is currently active (`activeSocietyId`).
 * - Synchronizes `activeSocietyId` with the Axios client header helper
 *   (`setActiveSocietyId` in `src/lib/api.js`) so backend requests are scoped
 *   to the selected society.
 * - Invalidates React Query caches whenever the active society or its
 *   subscription metadata changes so stale cross-society data is never shown.
 * - Supports "super admin impersonation/management mode", injecting a virtual
 *   membership entry so platform admins can operate inside any society UI.
 * - Controls the global subscription upgrade modal (`isUpgradeModalOpen`).
 *
 * Persistence edge cases:
 * - Persists `activeSocietyId` and `isSuperAdminManaging` under the
 *   `"residentone.active-society"` localStorage key.
 * - Persists `societies` ONLY while `isSuperAdminManaging` is true, allowing
 *   a super admin's virtual society context to survive browser refreshes.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import api, { setActiveSocietyId } from "../lib/api";
import queryClient from "../lib/queryClient";

const useSocietyStore = create(
  persist(
    (set, get) => ({
      societies: [],
      activeSocietyId: null,
      isSuperAdminManaging: false,
      status: "idle",
      isUpgradeModalOpen: false,

      /** Opens/closes the subscription plan upgrade modal globally. */
      openUpgradeModal: () => set({ isUpgradeModalOpen: true }),
      closeUpgradeModal: () => set({ isUpgradeModalOpen: false }),

      /**
       * Fetches the user's memberships from `/memberships/my-societies` and
       * reconciles `activeSocietyId`.
       *
       * Selection priority:
       * 1. If a super admin is already managing a society, keep that virtual
       *    context intact and return early.
       * 2. Keep the persisted `activeSocietyId` if the user still belongs to it.
       * 3. Otherwise default to the first available society, or `null` if none.
       */
      loadMySocieties: async () => {
        set({ status: "loading" });
        try {
          const response = await api.get("/memberships/my-societies");
          const societies = response.data.data || [];
          const { activeSocietyId, isSuperAdminManaging } = get();

          // If super admin is currently managing a society, preserve it
          if (isSuperAdminManaging && activeSocietyId) {
            setActiveSocietyId(activeSocietyId);
            set({ status: "ready" });
            return;
          }

          const stillAuthorized =
            activeSocietyId && societies.some((s) => s.society.id === activeSocietyId);

          let nextActiveId;
          if (stillAuthorized) {
            nextActiveId = activeSocietyId;
          } else if (societies.length > 0) {
            nextActiveId = societies[0].society.id;
          } else {
            nextActiveId = null;
          }

          setActiveSocietyId(nextActiveId);
          set({ societies, activeSocietyId: nextActiveId, status: "ready" });
        } catch (error) {
          set({ status: "error" });
          throw error;
        }
      },

      /**
       * Switches the active society to another authorized membership, updates
       * the API header context, and invalidates all React Query caches so
       * mounted pages refetch data for the newly selected society.
       */
      setActiveSociety: (societyId) => {
        const { societies, activeSocietyId } = get();
        const target = societies.find((s) => s.society.id === societyId);
        if (!target || societyId === activeSocietyId) return;

        setActiveSocietyId(societyId);
        set({ activeSocietyId: societyId });

        queryClient.invalidateQueries();
      },

      /**
       * Enters a society in super-admin management mode by prepending a virtual
       * membership record (granting `super_admin` + `society_admin` roles with
       * no bound units). Replaces any prior entry with the same id to avoid
       * duplicates, switches API headers, and invalidates cached queries.
       */
      enterSocietyAsSuperAdmin: (society) => {
        const socId = society.id || society._id;
        const virtualEntry = {
          society: {
            id: socId,
            name: society.name,
            city: society.city,
            state: society.state,
            address: society.address,
            societyType: society.societyType,
            isActive: society.isActive,
            totalUnits: society.totalUnits,
            subscriptionPlan: society.subscriptionPlan,
            subscriptionBilling: society.subscriptionBilling,
            subscriptionStartedAt: society.subscriptionStartedAt,
            subscriptionExpiresAt: society.subscriptionExpiresAt,
            isSubscriptionPaid: society.isSubscriptionPaid,
            appliedReferralCode: society.appliedReferralCode || null,
            appliedCouponCode: society.appliedCouponCode || null,
            discountAppliedAmount: society.discountAppliedAmount || 0,
          },
          role: "super_admin",
          additionalRoles: ["society_admin"],
          units: [],
        };
        const existing = get().societies.filter((s) => s.society.id !== socId);
        setActiveSocietyId(socId);
        set({
          societies: [virtualEntry, ...existing],
          activeSocietyId: socId,
          isSuperAdminManaging: true,
        });
        queryClient.invalidateQueries();
      },

      /**
       * Patches subscription/billing fields on the active society inside local
       * state (checking both `id` and `_id`) and invalidates queries so gated
       * features reflect plan upgrades immediately without a full reload.
       */
      updateActiveSocietySubscription: (updates) => {
        const { societies, activeSocietyId } = get();
        const nextSocieties = societies.map((s) => {
          if (s.society.id === activeSocietyId || s.society._id === activeSocietyId) {
            return {
              ...s,
              society: {
                ...s.society,
                ...updates,
              },
            };
          }
          return s;
        });
        set({ societies: nextSocieties });
        queryClient.invalidateQueries();
      },

      /**
       * Leaves super-admin society management mode by clearing the active
       * society header and flag, then invalidating React Query caches.
       */
      exitSuperAdminSocietyMode: () => {
        setActiveSocietyId(null);
        set({
          activeSocietyId: null,
          isSuperAdminManaging: false,
        });
        queryClient.invalidateQueries();
      },

      /**
       * Fully clears society context, resets status back to `"idle"` (so the
       * next login re-hydrates via `AuthProvider`), and purges React Query's
       * entire cache to prevent cross-account data leaks.
       */
      reset: () => {
        setActiveSocietyId(null);
        set({ societies: [], activeSocietyId: null, isSuperAdminManaging: false, status: "idle" });
        queryClient.clear();
      },
    }),
    {
      name: "residentone.active-society",
      // Avoid caching regular users' full membership lists in localStorage;
      // only persist `societies` when a super admin is managing a virtual entry.
      partialize: (state) => ({
        activeSocietyId: state.activeSocietyId,
        isSuperAdminManaging: state.isSuperAdminManaging,
        societies: state.isSuperAdminManaging ? state.societies : [],
      }),
    }
  )
);

// ---------------------------------------------------------------------------
// Store Selectors
// Reusable derived selectors to keep consuming components concise and aligned.
// ---------------------------------------------------------------------------

/** Returns all membership entries currently available in the store. */
export const selectAvailableSocieties = (state) => state.societies;

/** Returns the membership entry matching `activeSocietyId`, or `null`. */
export const selectActiveMembership = (state) =>
  state.societies.find((s) => s.society.id === state.activeSocietyId) || null;

/** Returns the active society metadata object, or `null` if none is selected. */
export const selectActiveSociety = (state) => selectActiveMembership(state)?.society || null;

/** Returns the user's first linked unit in the active society, or `null`. */
export const selectPrimaryUnit = (state) => {
  const membership = selectActiveMembership(state);
  return membership?.units?.[0] || null;
};

export default useSocietyStore;
