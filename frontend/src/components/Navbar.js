import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import useAuthStore from "../stores/auth.store";
import useSocietyModalStore from "../stores/societyModal.store";
import PlayStoreButton from "./PlayStoreButton";

/**
 * Cards displayed inside the desktop "Features" hover menu.
 * Each entry points to `/features` while summarizing a core ResidentOne module group.
 */
const FEATURE_DROPDOWN_MODULES = [
  {
    title: "Maintenance & UPI",
    desc: "Automated billing, instant WhatsApp links & zero-reconciliation Cashfree UPI.",
    icon: "payments",
    to: "/features",
  },
  {
    title: "Gate Security & Intercom",
    desc: "Digital visitor passes, guard console & live guard audio intercom.",
    icon: "shield_person",
    to: "/features",
  },
  {
    title: "Audit & AGM Accounting",
    desc: "Statutory audit ledgers, expense logs & CA-ready Excel exports.",
    icon: "account_balance",
    to: "/features",
  },
  {
    title: "Helpdesk & Amenities",
    desc: "Complaint SLA resolution & clubhouse conflict-free bookings.",
    icon: "support_agent",
    to: "/features",
  },
];

/**
 * Top-level marketing links shared by both the desktop nav and the mobile sheet.
 */
const navItems = [
  { label: "Pricing", to: "/pricing" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
  { label: "Become a Freelancer", to: "/become-freelancer" },
];

/** Shared desktop link styling: plain text with a 2px emerald underline when active. */
const navLinkBase =
  "relative inline-flex items-center gap-1 whitespace-nowrap py-2 text-body-sm no-underline transition-colors duration-150";

/**
 * Sticky top navigation bar for the public marketing site.
 *
 * Layout & motion:
 * - 66px tall white bar with a hairline bottom border at the top of the page.
 * - Once the page scrolls, it settles into EntryMate's compact floating bar: 12px
 *   from the top, sides inset by `clamp(80px, 14vw, 240px)` total, 14px corners,
 *   a soft shadow and translucent white fill — animated with a 0.55s ease-out curve.
 *   Below 900px the inset tightens to 16px per side, top 8px and 11px corners.
 * - Desktop (lg+): logo, plain text links, Features mega-menu, Sign In + Create Society.
 * - Below lg: logo and menu toggle only, matching EntryMate's uncluttered mobile bar;
 *   the flat sheet menu below the bar carries all account and onboarding actions.
 *
 * Props: None (reads auth state from `useAuthStore` and triggers `CreateSocietyModal` via
 * `useSocietyModalStore`).
 * Consumers: `src/components/PublicLayout.js`.
 */
export default function Navbar() {
  const location = useLocation();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const openSocietyModal = useSocietyModalStore((s) => s.open);
  // Controls mobile sheet visibility, desktop Features menu hover and compact-on-scroll state.
  const [open, setOpen] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Always collapse the mobile sheet and desktop menu when the route changes.
  useEffect(() => {
    setOpen(false);
    setFeaturesOpen(false);
  }, [location.pathname]);

  // Switch into the compact floating bar as soon as the page moves past its top edge.
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 24);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Prevent background page scrolling while the mobile sheet is open,
  // and always restore default overflow on close or unmount.
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const featuresActive = location.pathname === "/features";

  return (
    <>
      <header
        className={`sticky z-50 mx-auto border border-transparent border-b-black/[0.08] bg-white transition-[top,width,border-radius,background-color,box-shadow,border-color] duration-[550ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          scrolled
            ? "top-2 w-[calc(100%_-_32px)] rounded-[11px] border-black/[0.08] bg-white/95 shadow-[0_8px_24px_rgba(0,35,22,0.11)] min-[900px]:top-3 min-[900px]:w-[calc(100%_-_clamp(80px,14vw,240px))] min-[900px]:rounded-[14px]"
            : "top-0 w-full rounded-none bg-white"
        }`}
      >
        <nav className="mx-auto flex h-[76px] max-w-container items-center gap-4 px-4 sm:px-6 md:px-8">
          {/* Logo */}
          <Link
            to="/"
            className="flex shrink-0 flex-col items-start justify-center gap-0.5 no-underline active:translate-y-px"
            aria-label="ResidentOne home — a product of Inoverse Technologies"
          >
            <img
              src="/residentone-logo.png"
              alt="ResidentOne"
              width={164}
              height={22}
              className="h-[22px] w-[164px] object-contain"
            />
            <span className="block text-[11px] font-normal leading-tight text-on-surface-variant">
              by Inoverse Technologies
            </span>
          </Link>

          {/* Desktop Navigation Links: plain text row with an emerald underline for the active page */}
          <div className="hidden flex-1 items-center gap-6 lg:flex xl:gap-7 lg:pl-6 xl:pl-8">
            {/* Features with Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setFeaturesOpen(true)}
              onMouseLeave={() => setFeaturesOpen(false)}
            >
              <Link
                to="/features"
                className={`${navLinkBase} ${
                  featuresActive || featuresOpen
                    ? "font-semibold text-primary"
                    : "font-medium text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <span>Features</span>
                <span
                  aria-hidden="true"
                  className={`material-symbols-outlined text-[16px] transition-transform duration-200 ${
                    featuresOpen ? "rotate-180" : ""
                  }`}
                >
                  expand_more
                </span>
                {(featuresActive || featuresOpen) && (
                  <span className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-primary" />
                )}
              </Link>

              {/* Hover menu: module list beside a solid deep-emerald summary column */}
              {featuresOpen && (
                <div className="absolute left-0 top-full z-50 w-[min(640px,calc(100vw-3rem))] pt-4">
                  <div className="flex overflow-hidden rounded-md border border-black/[0.08] bg-white shadow-[0_16px_40px_rgba(0,35,22,0.10)]">
                    <div className="flex-1 p-2.5">
                      <div className="px-3 pb-2 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-on-surface-muted">
                        Platform modules
                      </div>

                      <div className="grid grid-cols-2 gap-0.5">
                        {FEATURE_DROPDOWN_MODULES.map((mod) => (
                          <Link
                            key={mod.title}
                            to={mod.to}
                            onClick={() => setFeaturesOpen(false)}
                            className="group flex items-start gap-3 rounded p-3 no-underline transition-colors hover:bg-surface-container-low"
                          >
                            <span
                              aria-hidden="true"
                              className="material-symbols-outlined mt-0.5 shrink-0 text-[20px] text-primary"
                            >
                              {mod.icon}
                            </span>
                            <span>
                              <span className="block text-xs font-semibold leading-tight text-on-surface transition-colors group-hover:text-primary">
                                {mod.title}
                              </span>
                              <span className="mt-1 block text-[11px] leading-snug text-on-surface-variant">
                                {mod.desc}
                              </span>
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>

                    {/* Summary column: every module included in every plan */}
                    <div className="hidden w-[200px] shrink-0 flex-col justify-between gap-6 border-l border-black/[0.06] bg-primary-deep p-5 text-white xl:flex">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-300">
                          Every plan
                        </p>
                        <p className="mt-3 font-display text-[17px] font-bold leading-snug">
                          All 8+ modules in one subscription.
                        </p>
                        <p className="mt-2 text-xs leading-relaxed text-white/70">
                          No feature gates and no add-ons to buy later — everything is unlocked from day one.
                        </p>
                      </div>
                      <Link
                        to="/features"
                        onClick={() => setFeaturesOpen(false)}
                        className="group inline-flex items-center gap-1.5 text-xs font-semibold text-white no-underline"
                      >
                        <span>Explore all modules</span>
                        <span
                          aria-hidden="true"
                          className="material-symbols-outlined text-[15px] transition-transform duration-150 group-hover:translate-x-0.5"
                        >
                          arrow_forward
                        </span>
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Other Nav Items */}
            {navItems.map((item) => {
              const isActive = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`${navLinkBase} ${
                    isActive
                      ? "font-semibold text-primary"
                      : "font-medium text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-primary" />
                  )}
                </Link>
              );
            })}
          </div>

          {/* Desktop actions: Become a Freelancer pill + Sign In text link + solid Create Society button */}
          <div className="ml-auto hidden shrink-0 items-center gap-4 lg:flex">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 whitespace-nowrap text-body-sm font-medium text-on-surface no-underline transition-colors hover:text-primary"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-primary">
                  dashboard
                </span>
                Dashboard
              </Link>
            ) : (
              <Link
                to="/login"
                className="whitespace-nowrap text-body-sm font-medium text-on-surface no-underline transition-colors hover:text-primary"
              >
                Sign In
              </Link>
            )}
            <Link
              to="/become-freelancer"
              className="hidden xl:inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-primary/25 bg-primary/5 px-3 py-2 text-body-sm font-semibold text-primary no-underline transition-colors hover:bg-primary/10"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[17px]">
                handshake
              </span>
              Become a Freelancer
            </Link>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                openSocietyModal();
              }}
              className="group inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded bg-primary px-4 py-2.5 text-body-sm font-semibold text-white transition-colors duration-150 hover:bg-primary-hover"
            >
              <span>Create Society</span>
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[17px] transition-transform duration-150 group-hover:translate-x-0.5"
              >
                arrow_forward
              </span>
            </button>
          </div>

          {/* Mobile actions: menu toggle only, matching EntryMate's clean mobile bar */}
          <div className="ml-auto flex items-center lg:hidden">
            <button
              type="button"
              onClick={() => setOpen(!open)}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-black/[0.10] bg-white text-on-surface transition-colors hover:bg-surface-container-low"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[22px]">
                {open ? "close" : "menu"}
              </span>
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile sheet backdrop (clicking outside dismisses the menu) */}
      {open && (
        <button
          aria-label="Close menu"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-40 bg-black/25 lg:hidden"
          tabIndex={-1}
        />
      )}

      {/* Mobile sheet: flat white panel tucked directly below the bar */}
      <div
        className={`fixed inset-x-0 z-40 border-b border-black/[0.08] bg-white shadow-[0_16px_40px_rgba(0,35,22,0.10)] transition-all duration-300 ease-out lg:hidden ${
          scrolled ? "top-[72px]" : "top-[66px]"
        } ${open ? "visible translate-y-0 opacity-100" : "pointer-events-none invisible -translate-y-1 opacity-0"}`}
        aria-hidden={!open}
      >
        <div className="max-h-[calc(100dvh-5rem)] overflow-y-auto px-4 pb-5 pt-3">
          <div className="flex flex-col">
            <Link
              to="/features"
              onClick={() => setOpen(false)}
              className={`flex items-center justify-between border-b border-black/[0.06] py-3 text-body-sm no-underline transition-colors ${
                featuresActive
                  ? "font-semibold text-primary"
                  : "font-medium text-on-surface hover:text-primary"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-primary">
                  grid_view
                </span>
                Features &amp; Modules
              </span>
              <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-on-surface-muted">
                chevron_right
              </span>
            </Link>

            {navItems.map((item) => {
              const isActive = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className={`flex items-center justify-between border-b border-black/[0.06] py-3 text-body-sm no-underline transition-colors ${
                    isActive
                      ? "font-semibold text-primary"
                      : "font-medium text-on-surface hover:text-primary"
                  }`}
                >
                  {item.label}
                  <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-on-surface-muted">
                    chevron_right
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                onClick={() => setOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded border border-black/[0.10] py-2.5 text-body-sm font-semibold text-on-surface no-underline transition-colors hover:bg-surface-container-low"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-primary">
                  dashboard
                </span>
                Dashboard
              </Link>
            ) : (
              <Link
                to="/login"
                onClick={() => setOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded border border-black/[0.10] py-2.5 text-body-sm font-semibold text-on-surface no-underline transition-colors hover:bg-surface-container-low"
              >
                Sign In
              </Link>
            )}
            <Link
              to="/register"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-1.5 rounded bg-primary py-2.5 text-body-sm font-semibold text-white no-underline transition-colors hover:bg-primary-hover"
            >
              Create account
            </Link>
          </div>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              openSocietyModal();
            }}
            className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-2 rounded border border-primary/25 py-2.5 text-body-sm font-semibold text-primary transition-colors hover:bg-primary-light"
          >
            Create Society
          </button>

          <PlayStoreButton className="mt-3 w-full justify-center" />

          <p className="mt-4 text-center text-xs text-on-surface-muted">
            No setup fee · All modules included
          </p>
        </div>
      </div>
    </>
  );
}
