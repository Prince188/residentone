import { Link } from "react-router-dom";
import useSocietyModalStore from "../stores/societyModal.store";
import PlayStoreButton from "./PlayStoreButton";

/**
 * Marketing routes grouped in the footer link columns.
 */
const platformLinks = [
  { label: "Features & Modules", to: "/features" },
  { label: "Pricing & Plans", to: "/pricing" },
  { label: "Become a Freelancer", to: "/become-freelancer" },
  { label: "Freelancer Login", to: "/freelancer/login" },
  { label: "About ResidentOne", to: "/about" },
  { label: "Contact Sales & Support", to: "/contact" },
];

const complianceLinks = [
  { label: "Privacy Policy", to: "/privacy" },
  { label: "Terms of Service", to: "/terms" },
  { label: "DPDP Resident Rights", to: "/privacy#rights" },
];

/** Shared footer link styling: soft white on deep emerald. */
const footerLinkClass =
  "text-body-sm text-white/70 no-underline transition-colors duration-150 hover:text-white";

/**
 * Public marketing site footer rendered at the bottom of every page inside `PublicLayout`.
 *
 * Layout role:
 * - A flat, full-width deep-emerald band with a hairline top edge (no floating panel or glow blobs).
 * - Top CTA row with the headline, a short paragraph and rectangular actions.
 * - Link grid: brand summary + direct phone/email contact links, platform routes, and
 *   compliance/trust routes.
 * - Bottom bar with the dynamic copyright year and encryption note.
 *
 * Props: None.
 * Consumers: `src/components/PublicLayout.js`.
 */
export default function Footer() {
  const openSocietyModal = useSocietyModalStore((s) => s.open);

  return (
    <footer className="border-t border-white/10 bg-primary-deep text-white">
      <div className="mx-auto max-w-container px-4 pt-14 sm:px-6 md:px-8 md:pt-20">
        {/* CTA row: headline, supporting copy, and actions */}
        <div className="flex flex-col gap-8 border-b border-white/10 pb-12 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <p className="flex items-center gap-3 text-sm font-semibold text-emerald-300">
              <span aria-hidden="true" className="h-px w-7 bg-emerald-300" />
              ResidentOne
            </p>
            <h2 className="mt-5 font-display text-[30px] font-bold leading-[1.1] tracking-[-0.02em] text-white md:text-[38px]">
              Run your society like clockwork.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-white/65">
              One place for maintenance billing, gate passes, complaints and committee notices.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                openSocietyModal();
              }}
              className="group inline-flex cursor-pointer items-center gap-2 rounded bg-white px-5 py-3 text-body-sm font-semibold text-primary-deep transition-colors duration-150 hover:bg-emerald-50"
            >
              <span>Create your society</span>
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[18px] transition-transform duration-150 group-hover:translate-x-0.5"
              >
                arrow_forward
              </span>
            </button>
            <Link
              to="/login"
              className="inline-flex items-center rounded border border-white/25 px-5 py-3 text-body-sm font-semibold text-white no-underline transition-colors duration-150 hover:border-white/60 hover:bg-white/5"
            >
              Sign in
            </Link>
            <PlayStoreButton variant="light" />
          </div>
        </div>

        {/* Link grid: brand + contacts, platform routes, compliance routes */}
        <div className="grid grid-cols-1 gap-10 py-12 md:grid-cols-12">
          <div className="md:col-span-6">
            <Link
              to="/"
              aria-label="ResidentOne home"
              className="inline-flex rounded bg-white px-3 py-2 no-underline"
            >
              <img
                src="/residentone-logo.png"
                alt="ResidentOne"
                width={179}
                height={24}
                loading="lazy"
                className="h-6 w-auto object-contain"
              />
            </Link>
            <p className="mt-3 text-[13px] text-white/55">
              A product by <strong className="font-semibold text-white/85">Inoverse Technologies</strong>
            </p>
            <p className="mt-4 max-w-md text-body-sm leading-relaxed text-white/60">
              Maintenance billing, visitor gate passes and society accounts for Indian housing
              societies.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 text-sm">
              <a
                href="tel:+919106269655"
                className="flex w-fit items-center gap-2 font-semibold text-white no-underline transition-colors hover:text-emerald-300"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-emerald-300">
                  call
                </span>
                +91 91062 69655
              </a>
              <a
                href="mailto:support@residentone.in"
                className="flex w-fit items-center gap-2 text-white/70 no-underline transition-colors hover:text-white"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-emerald-300">
                  mail
                </span>
                support@residentone.in
              </a>
            </div>
          </div>

          <nav className="md:col-span-3" aria-label="Platform">
            <h4 className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-white/40">
              Platform
            </h4>
            <div className="flex flex-col gap-3">
              {platformLinks.map((link) => (
                <Link key={link.to} to={link.to} className={footerLinkClass}>
                  {link.label}
                </Link>
              ))}
            </div>
          </nav>

          <nav className="md:col-span-3" aria-label="Compliance and trust">
            <h4 className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-white/40">
              Compliance &amp; Trust
            </h4>
            <div className="flex flex-col gap-3">
              {complianceLinks.map((link) => (
                <Link key={link.to} to={link.to} className={footerLinkClass}>
                  {link.label}
                </Link>
              ))}
            </div>
          </nav>
        </div>

        {/* Bottom bar: copyright and encryption note */}
        <div className="flex flex-col gap-3 border-t border-white/10 py-6 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between">
          <p>
            &copy; {new Date().getFullYear()} ResidentOne Society Management Platform. A product of
            Inoverse Technologies. All rights reserved.
          </p>
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="material-symbols-outlined text-[15px] text-emerald-300">
              lock
            </span>
            256-bit SSL encryption
          </span>
        </div>
      </div>
    </footer>
  );
}
