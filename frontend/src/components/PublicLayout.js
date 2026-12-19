import Navbar from "./Navbar";
import Footer from "./Footer";
import CreateSocietyModal from "../features/society/CreateSocietyModal";

/**
 * Page shell for all unauthenticated/public marketing routes (landing, features, pricing,
 * about, contact, legal pages).
 *
 * Layout role:
 * - Uses a full-viewport flex column so `<main>` expands to push `Footer` to the bottom on
 *   short pages.
 * - Mounts the shared `Navbar`, `Footer`, and global `CreateSocietyModal` so any CTA inside
 *   the navbar or page body can open the society-creation flow.
 *
 * Props:
 * - `children` (ReactNode): Public page content rendered inside `<main>`.
 *
 * Consumers: Public routes in `src/App.js` / router definition.
 */
export default function PublicLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      {/* Global onboarding modal controlled by `useSocietyModalStore` */}
      <CreateSocietyModal />
    </div>
  );
}
