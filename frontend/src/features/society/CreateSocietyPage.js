/**
 * @file CreateSocietyPage.js
 * Lightweight fallback route (`/create-society`) that opens the global
 * `CreateSocietyModal` overlay rather than rendering a separate standalone form page.
 *
 * Store & Navigation:
 * - Reads `isOpen` and calls `open()` from `useSocietyModalStore` on mount/update.
 * - Renders a minimal backdrop hint with buttons to re-open the modal or return home.
 */
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import useSocietyModalStore from "../../stores/societyModal.store";
import { captureReferralFromSearch } from "../../lib/referralAttribution";

// This route now just triggers the popup overlay (per request: no separate page).
// Direct visit to /create-society auto-opens modal and shows backdrop hint.

export default function CreateSocietyPage() {
  const open = useSocietyModalStore((s) => s.open);
  const isOpen = useSocietyModalStore((s) => s.isOpen);
  const navigate = useNavigate();
  const location = useLocation();

  // Capture any ?ref= query parameter before opening the modal so it pre-fills.
  useEffect(() => {
    if (location.search) {
      captureReferralFromSearch(location.search);
    }
    if (!isOpen) open();
  }, [open, isOpen, location.search]);

  return (
    <div className="flex-grow flex flex-col items-center justify-center bg-surface-container-lowest pt-16 md:pt-24 p-8 text-center">
      {/* Fallback backdrop message and quick actions shown behind the modal overlay */}
      <div className="max-w-md">
        <h2 className="font-headline-lg text-headline-lg text-on-surface">Create Society</h2>
        <p className="font-body-md text-body-md text-on-surface-variant mt-2">Use the overlay to create your society. Wings / Floors / G handling included.</p>
        <button onClick={() => open()} className="mt-6 bg-primary text-on-primary px-6 py-3 rounded-xl font-semibold hover:bg-inverse-surface transition-colors">Open Create Society</button>
        <button onClick={() => navigate("/")} className="mt-3 block mx-auto text-label-md text-primary hover:underline">Back to Home</button>
      </div>
    </div>
  );
}
