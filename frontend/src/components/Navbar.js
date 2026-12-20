import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import useAuthStore from "../stores/auth.store";
import useSocietyModalStore from "../stores/societyModal.store";
import PlayStoreButton from "./PlayStoreButton";

/**
 * Cards displayed inside the desktop "Features" hover mega-menu.
 * Each entry points to `/features` while summarizing a core ResidentOne module group.
 * Icon tiles use the site-wide emerald tint (`bg-primary/10 text-primary`), matching the
 * floating chips and feature cards on the landing page.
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
 * Top-level marketing links shared by both the desktop nav pill and the mobile sheet.
 */
const navItems = [
  { label: "Pricing", to: "/pricing" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

/**
 * Fixed top navigation bar for the public marketing site.
 *
 * Styled in the same design system as the landing page and footer: frosted white glass,
 * hairline borders, fully-rounded pills/buttons, squircle (`rounded-2xl`) cards, and soft
 * emerald-tinted shadows.
 *
 * Layout role:
 * - Mounted above `<main>` inside `PublicLayout` with `fixed top-0 z-50`.
 * - Always a floating glass island (never a full-width bar): on scroll past 20px it shrinks
 *   in height, lifts closer to the top, and deepens its shadow over 500ms. Both states declare
 *   the same properties so every value interpolates instead of snapping.
 * - Links sit as plain text with an emerald dot marking the active page (no pill track);
 *   the Features mega-menu adds a featured emerald panel beside the module list.
 * - Provides auth/onboarding CTAs on desktop (`md+`) plus a floating sheet menu with scroll lock on mobile.
 *
 * Props: None (reads auth state from `useAuthStore` and triggers `CreateSocietyModal` via
 * `useSocietyModalStore`).
 * Consumers: `src/components/PublicLayout.js`.
 */
export default function Navbar() {
  const location = useLocation();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const openSocietyModal = useSocietyModalStore((s) => s.open);
  // Controls mobile sheet visibility, floating pill scroll elevation, and desktop mega-menu hover state.
  const [open, setOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);

  // Track vertical scroll position (passively, rAF-throttled) so the bar transitions into a floating pill past 20px.
  // The initial call syncs state when the page (re)loads already scrolled, avoiding a snap on first scroll.
  useEffect(() => {
    let frameId = null;
    const handleScroll = () => {
      if (frameId !== null) return;
      frameId = requestAnimationFrame(() => {
        frameId = null;
        setIsScrolled(window.scrollY > 20);
      });
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (frameId !== null) cancelAnimationFrame(frameId);
    };
  }, []);

  // Automatically collapse the mobile sheet and desktop mega-menu whenever the route changes.
  useEffect(() => {
    setOpen(false);
    setFeaturesOpen(false);
  }, [location.pathname]);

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

  // The floating mobile sheet hangs 8px below the island's bottom edge, so its offset follows the shrink.
  const sheetTop = isScrolled ? "top-[72px]" : "top-[84px] sm:top-[88px]";

  return (
    <>
      {/* Fixed outer header wrapper uses pointer-events-none so surrounding padding never blocks page clicks */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-[padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none px-3 sm:px-6 ${
          isScrolled ? "pt-2" : "pt-3 sm:pt-4"
        }`}
      >
        {/* Floating glass island: inset highlight ring + soft emerald shadow, in both scroll states */}
        <nav
          className={`pointer-events-auto transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] mx-auto w-full max-w-6xl rounded-full border px-4 sm:px-6 ${
            isScrolled
              ? "h-14 md:h-16 bg-white/95 backdrop-blur-2xl border-black/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_16px_40px_rgba(0,35,22,0.12)]"
              : "h-16 md:h-[68px] bg-white/80 backdrop-blur-xl border-black/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_8px_24px_rgba(0,35,22,0.08)]"
          } flex items-center justify-between`}
        >
          {/* Logo */}
          <Link
            to="/"
            className="flex items-center gap-2 tracking-tight no-underline shrink-0 group active:scale-[0.98] transition-transform"
          >
            <img
              src="/logo-transparent.png"
              alt="ResidentOne"
              className="h-8 md:h-9 w-auto object-contain"
            />
          </Link>

          {/* Desktop Navigation Links: plain text row, emerald dot marks the active page */}
          <div className="hidden md:flex items-center gap-1">
            {/* Features with Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setFeaturesOpen(true)}
              onMouseLeave={() => setFeaturesOpen(false)}
            >
              <Link
                to="/features"
                className={`relative text-body-sm font-medium px-3.5 py-2 rounded-full transition-all duration-150 no-underline inline-flex items-center gap-1 ${
                  location.pathname === "/features" || featuresOpen
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-on-surface-variant hover:text-on-surface hover:bg-black/[0.04]"
                }`}
              >
                <span>Features</span>
                <span
                  className={`material-symbols-outlined text-[16px] transition-transform duration-200 ${
                    featuresOpen ? "rotate-180 text-primary" : "text-on-surface-muted"
                  }`}
                >
                  expand_more
                </span>
                {(location.pathname === "/features" || featuresOpen) && (
                  <span className="absolute -bottom-[5px] left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-primary" />
                )}
              </Link>

              {/* Hover mega-menu: module list beside a featured emerald panel (landing-page dark card style).
                  Centred on the link at `lg` via a negative margin, since the fade-slide-up keyframe owns `transform`. */}
              {featuresOpen && (
                <div className="absolute left-0 lg:left-1/2 top-full lg:-ml-[330px] pt-3 w-[min(660px,calc(100vw-3rem))] animate-fade-slide-up z-50">
                  <div className="flex overflow-hidden rounded-2xl border border-black/[0.08] bg-white/95 backdrop-blur-xl shadow-[0_24px_60px_rgba(0,35,22,0.16)]">
                    <div className="flex-1 p-3">
                      <div className="text-[11px] font-bold text-on-surface-muted uppercase tracking-wider px-2 pt-1 pb-2 border-b border-black/[0.04] flex items-center justify-between">
                        <span>Platform Modules</span>
                        <span className="text-[10px] text-primary font-semibold">Zero Setup Fee</span>
                      </div>

                      <div className="grid grid-cols-2 gap-1 pt-2">
                        {FEATURE_DROPDOWN_MODULES.map((mod) => (
                          <Link
                            key={mod.title}
                            to={mod.to}
                            onClick={() => setFeaturesOpen(false)}
                            className="p-3 rounded-xl hover:bg-surface-container-low transition-all flex items-start gap-3 no-underline group"
                          >
                            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                              <span className="material-symbols-outlined text-[20px]">{mod.icon}</span>
                            </div>
                            <div>
                              <div className="text-xs font-bold text-on-surface group-hover:text-primary transition-colors leading-tight">
                                {mod.title}
                              </div>
                              <div className="text-[11px] text-on-surface-variant mt-0.5 leading-snug line-clamp-2">
                                {mod.desc}
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>

                    {/* Featured panel: every module included in every plan */}
                    <div className="hidden xl:flex w-[220px] shrink-0 flex-col justify-between gap-6 bg-gradient-to-br from-primary-deep via-primary to-emerald-600 p-5 text-white">
                      <div>
                        <span className="inline-flex items-center rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">
                          Every plan
                        </span>
                        <p className="mt-4 font-display text-[17px] font-bold leading-snug">
                          All 8+ modules in one subscription.
                        </p>
                        <p className="mt-2 text-xs leading-relaxed text-white/80">
                          No feature gates and no add-ons to buy later — everything is unlocked from day one.
                        </p>
                      </div>
                      <Link
                        to="/features"
                        onClick={() => setFeaturesOpen(false)}
                        className="group inline-flex items-center gap-1.5 text-xs font-bold text-white no-underline"
                      >
                        <span>Explore all modules</span>
                        <span className="material-symbols-outlined text-[15px] transition-transform duration-200 group-hover:translate-x-0.5">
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
                  className={`relative text-body-sm font-medium px-3.5 py-2 rounded-full transition-all duration-150 no-underline ${
                    isActive
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-on-surface-variant hover:text-on-surface hover:bg-black/[0.04]"
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute -bottom-[5px] left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-primary" />
                  )}
                </Link>
              );
            })}
          </div>

          {/* Desktop CTAs: contextual Dashboard/Sign In link and Create Society modal trigger */}
          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 text-body-sm font-semibold text-primary bg-primary-light px-4 py-2 rounded-full hover:bg-primary-fixed/40 transition-all no-underline active:scale-95"
              >
                <span className="material-symbols-outlined text-[18px]">dashboard</span>
                Dashboard
              </Link>
            ) : (
              <Link
                to="/login"
                className="text-body-sm font-medium text-on-surface hover:text-primary px-4 py-2 rounded-full hover:bg-black/[0.03] transition-all no-underline"
              >
                Sign In
              </Link>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                openSocietyModal();
              }}
              className="ios-btn-primary group bg-primary text-white text-body-sm font-semibold px-5 py-2.5 rounded-full shadow-[0_4px_16px_rgba(0,105,72,0.25)] hover:bg-primary-hover active:scale-[0.97] transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <span>Create Society</span>
              <span className="material-symbols-outlined text-[18px] transition-transform duration-200 group-hover:translate-x-0.5">
                arrow_forward
              </span>
            </button>
          </div>

          {/* Mobile quick actions: compact Create Society trigger and sheet toggle */}
          <div className="flex md:hidden items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                openSocietyModal();
              }}
              aria-label="Create Society"
              className="bg-primary text-white text-xs font-semibold px-3.5 py-2 rounded-full shadow-[0_4px_16px_rgba(0,105,72,0.25)] active:scale-95 transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">add_business</span>
              <span>Create</span>
            </button>
            <button
              type="button"
              onClick={() => setOpen(!open)}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              className="w-10 h-10 flex items-center justify-center rounded-full bg-white border border-black/[0.08] text-on-surface shadow-xs active:scale-95 transition-all shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]">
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
          className="fixed inset-0 bg-inverse-surface/20 backdrop-blur-sm z-40 md:hidden"
          tabIndex={-1}
        />
      )}

      {/* Mobile floating sheet: squircle glass card matching the landing page cards, below the bar */}
      <div
        className={`fixed inset-x-3 ${sheetTop} z-40 md:hidden overflow-hidden rounded-2xl border bg-white/95 backdrop-blur-2xl transition-all duration-300 ease-out ${
          open
            ? "max-h-[calc(100dvh-96px)] opacity-100 translate-y-0 border-black/[0.08] shadow-[0_20px_50px_rgba(0,35,22,0.14)]"
            : "pointer-events-none max-h-0 opacity-0 -translate-y-2 border-transparent shadow-none"
        }`}
        aria-hidden={!open}
      >
        <div className="max-h-[calc(100dvh-96px)] overflow-y-auto p-3">
          <div className="flex flex-col gap-1">
            {/* Features link on mobile */}
            <Link
              to="/features"
              onClick={() => setOpen(false)}
              className={`flex items-center justify-between px-4 py-3 rounded-2xl text-body-sm font-semibold transition-all no-underline ${
                location.pathname === "/features"
                  ? "bg-primary text-white shadow-[0_4px_14px_rgba(0,105,72,0.28)]"
                  : "text-on-surface hover:bg-surface-container"
              }`}
            >
              <span className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">grid_view</span>
                Features &amp; Modules
              </span>
              <span className="material-symbols-outlined text-[18px] opacity-60">chevron_right</span>
            </Link>

            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className={`flex items-center justify-between px-4 py-3 rounded-2xl text-body-sm font-semibold transition-all no-underline ${
                  location.pathname === item.to
                    ? "bg-primary text-white shadow-[0_4px_14px_rgba(0,105,72,0.28)]"
                    : "text-on-surface hover:bg-surface-container"
                }`}
              >
                {item.label}
                <span className="material-symbols-outlined text-[18px] opacity-60">chevron_right</span>
              </Link>
            ))}
          </div>

          <div className="mt-3 pt-3 border-t border-black/[0.06]">
            <div className="grid grid-cols-2 gap-2.5">
              {isAuthenticated ? (
                <Link
                  to="/dashboard"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center gap-1.5 bg-primary text-white rounded-full py-3 text-body-sm font-semibold no-underline shadow-[0_4px_14px_rgba(0,105,72,0.28)]"
                >
                  <span className="material-symbols-outlined text-[18px]">dashboard</span>
                  Dashboard
                </Link>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center gap-1.5 bg-surface-container text-on-surface rounded-full py-3 text-body-sm font-semibold no-underline hover:bg-surface-container-high transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">login</span>
                  Sign In
                </Link>
              )}
              <Link
                to="/register"
                onClick={() => setOpen(false)}
                className="flex items-center justify-center gap-1.5 bg-primary text-white rounded-full py-3 text-body-sm font-semibold no-underline shadow-[0_4px_14px_rgba(0,105,72,0.28)]"
              >
                <span className="material-symbols-outlined text-[18px]">person_add</span>
                Join
              </Link>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                openSocietyModal();
              }}
              className="mt-3 w-full flex items-center justify-center gap-2 bg-primary-light text-primary border border-primary/20 rounded-full py-3 text-body-sm font-bold hover:bg-primary-fixed/50 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">add_business</span>
              Create Society
            </button>
            <PlayStoreButton className="mt-3 w-full justify-center" />
            <p className="text-center text-xs text-on-surface-variant mt-4 flex items-center justify-center gap-1.5">
              <span className="material-symbols-outlined text-[15px] text-primary">verified_user</span>
              Zero setup fees · All modules included
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
