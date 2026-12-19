/**
 * Minimal UI Zustand store controlling the global `<CreateSocietyModal />`.
 *
 * Keeps modal visibility decoupled from individual headers, sidebars, and
 * empty-state buttons so any component in the tree can trigger society
 * creation without prop drilling. The modal itself is mounted once near the
 * root inside `src/App.js`.
 */
import { create } from "zustand";

const useSocietyModalStore = create((set) => ({
  /** Whether the Create Society modal is currently visible. */
  isOpen: false,
  /** Opens the Create Society modal. */
  open: () => set({ isOpen: true }),
  /** Closes the Create Society modal. */
  close: () => set({ isOpen: false }),
}));

export default useSocietyModalStore;
