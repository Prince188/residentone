import { Link } from "react-router-dom";
import useSocietyModalStore from "../stores/societyModal.store";
import PlayStoreButton from "./PlayStoreButton";

/**
 * Marketing routes grouped in the footer link columns.
 * Rendered with a hover arrow to match the navbar's interactive details.
 */
const platformLinks = [
  { label: "Features & Modules", to: "/features" },
  { label: "Pricing & Plans", to: "/pricing" },
  { label: "About ResidentOne", to: "/about" },
  { label: "Contact Sales & Support", to: "/contact" },
];

const complianceLinks = [
  { label: "Privacy Policy", to: "/privacy" },
  { label: "Terms of Service", to: "/terms" },
  { label: "DPDP Resident Rights", to: "/privacy#rights" },
];

/** Shared footer link styling: soft white on deep emerald, arrow fades in on hover. */
const footerLinkClass =
  "group flex w-fit items-center gap-1.5 text-body-sm text-white/75 no-underline transition-colors duration-200 hover:text-white";

/**
 * Public marketing site footer rendered at the bottom of every page inside `PublicLayout`.
 *
 * Layout role:
 * - A floating deep-emerald panel (inset from the page edges, squircle corners, soft shadow)
 *   echoing the floating glass navbar island, with the landing page's emerald glow blobs.
 * - Top CTA row with the platform status pill and Create Society / Sign in actions
 *   (the button opens the global `CreateSocietyModal` via `useSocietyModalStore`).
 * - Link grid: brand summary + direct phone/email contact links, platform routes, and
 *   compliance/trust routes, over an oversized cropped wordmark watermark.
 * - Bottom bar with the dynamic copyright year and the SSL trust indicator.
 *
 * Props: None.
 * Consumers: `src/components/PublicLayout.js`.
 */
export default function Footer() {
  const openSocietyModal = useSocietyModalStore((s) => s.open);

  return (
    <footer className="px-3 pb-3 pt-6 sm:px-6 sm:pb-6">
      <div className="relative mx-auto w-full max-w-[1400px] overflow-hidden rounded-[28px] bg-primary-deep text-white shadow-[0_24px_60px_rgba(0,35,22,0.18)]">
        {/* Emerald glow blobs, matching the landing hero ambiance */}
        <div aria-hidden="true" className="pointer-events-none absolute -top-32 right-[10%] h-72 w-72 rounded-full bg-emerald-400/15 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -left-16 h-80 w-80 rounded-full bg-primary/40 blur-3xl" />

        <div className="relative px-6 pt-12 sm:px-10 md:pt-16">
          {/* CTA row: status pill, headline, and primary/ghost actions */}
          <div className="flex flex-col gap-8 border-b border-white/10 pb-10 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-emerald-100 backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                Smart Society Platform
              </span>
              <h2 className="mt-5 font-display text-3xl font-bold leading-tight tracking-tight text-white md:text-4xl">
                Run your society like clockwork.
              </h2>
              <p className="mt-3 text-body-sm leading-relaxed text-white/70">
                One calm dashboard for maintenance billing, gate passes, and resident
                communication — so committee work stops feeling like paperwork.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  openSocietyModal();
                }}
                className="group inline-flex cursor-pointer items-center gap-2 rounded-full bg-white px-6 py-3 text-body-sm font-semibold text-primary-deep shadow-[0_12px_30px_rgba(0,0,0,0.25)] transition-all duration-150 hover:bg-emerald-50 active:scale-[0.97]"
              >
                <span>Create your society</span>
                <span className="material-symbols-outlined text-[18px] transition-transform duration-200 group-hover:translate-x-0.5">
                  arrow_forward
                </span>
              </button>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/5 px-6 py-3 text-body-sm font-semibold text-white no-underline backdrop-blur transition-all duration-150 hover:border-white/50 hover:bg-white/10 active:scale-[0.97]"
              >
                Sign in
              </Link>
              <PlayStoreButton variant="light" />
            </div>
          </div>

          {/* Link grid: brand + contacts, platform routes, compliance routes */}
          <div className="grid grid-cols-1 gap-10 py-10 md:grid-cols-12">
            <div className="md:col-span-6">
              {/* Wordmark sits on a white pill so it stays legible on the deep emerald panel */}
              <Link
                to="/"
                className="inline-flex w-fit items-center rounded-full bg-white px-4 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.18)] transition-transform active:scale-[0.98]"
                aria-label="ResidentOne home"
              >
                <img src="/logo-transparent.png" alt="ResidentOne" className="h-7 w-auto object-contain md:h-8" />
              </Link>
              <p className="mt-5 max-w-md text-body-sm leading-relaxed text-white/65">
                Elevating modern residential societies with automated maintenance billing,
                instant digital visitor gate security, and seamless resident communication.
              </p>
              <div className="mt-6 flex flex-col gap-2.5 text-sm">
                <a href="tel:+919106269655" className="flex w-fit items-center gap-2 font-semibold text-white no-underline transition-colors hover:text-emerald-300">
                  <span className="material-symbols-outlined text-[16px] text-emerald-300">call</span>
                  +91 91062 69655
                </a>
                <a href="mailto:support@residentone.in" className="flex w-fit items-center gap-2 text-white/70 no-underline transition-colors hover:text-white">
                  <span className="material-symbols-outlined text-[16px] text-emerald-300">mail</span>
                  support@residentone.in
                </a>
              </div>
            </div>

            <nav className="md:col-span-3" aria-label="Platform">
              <h4 className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-white/45">Platform</h4>
              <div className="flex flex-col gap-3">
                {platformLinks.map((link) => (
                  <Link key={link.to} to={link.to} className={footerLinkClass}>
                    <span>{link.label}</span>
                    <span className="material-symbols-outlined text-[14px] text-emerald-300 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100">
                      arrow_outward
                    </span>
                  </Link>
                ))}
              </div>
            </nav>

            <nav className="md:col-span-3" aria-label="Compliance and trust">
              <h4 className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-white/45">Compliance &amp; Trust</h4>
              <div className="flex flex-col gap-3">
                {complianceLinks.map((link) => (
                  <Link key={link.to} to={link.to} className={footerLinkClass}>
                    <span>{link.label}</span>
                    <span className="material-symbols-outlined text-[14px] text-emerald-300 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100">
                      arrow_outward
                    </span>
                  </Link>
                ))}
              </div>
            </nav>
          </div>

          {/* Oversized cropped wordmark watermark */}
          <div aria-hidden="true" className="pointer-events-none select-none overflow-hidden">
            <p className="translate-y-[22%] whitespace-nowrap text-center font-display text-[clamp(2.75rem,12vw,185px)] font-bold leading-[0.85] tracking-tight text-white/[0.05]">
              ResidentOne
            </p>
          </div>

          {/* Bottom bar: copyright and encryption trust indicator */}
          <div className="flex flex-col gap-3 border-t border-white/10 py-6 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
            <p>
              &copy; {new Date().getFullYear()} ResidentOne Society Management Platform. All rights reserved.
            </p>
            <span className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[15px] text-emerald-300">shield</span>
              256-bit SSL Bank-Grade Encryption
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
