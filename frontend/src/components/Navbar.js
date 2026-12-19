import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import useAuthStore from "../stores/auth.store";
import useSocietyModalStore from "../stores/societyModal.store";

/**
 * Entries listed inside the desktop "Features" hover menu.
 * Each entry points to `/features` while summarizing a core ResidentOne module group.
 * Rendered as numbered text rows (no icon tiles) to keep the masthead print-like.
 */
const FEATURE_DROPDOWN_MODULES = [
  {
    title: "Maintenance & UPI",
    desc: "Automated billing, instant WhatsApp links & zero-reconciliation Cashfree UPI.",
    to: "/features",
  },
  {
    title: "Gate Security & Intercom",
    desc: "Digital visitor passes, guard console & live guard audio intercom.",
    to: "/features",
  },
  {
    title: "Audit & AGM Accounting",
    desc: "Statutory audit ledgers, expense logs & CA-ready Excel exports.",
    to: "/features",
  },
  {
    title: "Helpdesk & Amenities",
    desc: "Complaint SLA resolution & clubhouse conflict-free bookings.",
    to: "/features",
  },
];

/**
 * Top-level marketing links shared by the desktop masthead and the mobile drawer.
 * Numbered from 02 in the UI because Features holds slot 01.
 */
const navItems = [
  { label: "Pricing", to: "/pricing" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

/** Zero-padded index label ("1" -> "01") used beside every nav entry, masthead-style. */
const pad2 = (n) => String(n).padStart(2, "0");

/**
 * Fixed top navigation bar for the public marketing site — an editorial masthead, not a floating pill.
 *
 * Design notes (deliberately anti-template):
 * - Solid paper bar (`#FBFAF7`) with a 3px emerald top rule and a hairline bottom rule; no glass,
 *   blur, gradients, soft blob shadows, or rounded-full pills anywhere.
 * - Left-aligned cluster (wordmark + numbered uppercase links) instead of a centred pill nav;
 *   the Create Society button is a sharp rectangle with a hard offset shadow that presses in on click.
 * - On scroll past 20px the bar keeps the same flat shape and only shrinks in height
 *   (80px -> 64px on desktop) over 500ms, gaining a faint shadow.
 * - Desktop layout engages at `lg` (the numbered links + CTA need ~800px); below that a ruled mobile drawer is used.
 *
 * Props: None (reads auth state from `useAuthStore` and triggers `CreateSocietyModal` via
 * `useSocietyModalStore`).
 * Consumers: `src/components/PublicLayout.js`.
 */
export default function Navbar() {
  const location = useLocation();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const openSocietyModal = useSocietyModalStore((s) => s.open);
  // Controls mobile drawer visibility, masthead scroll shrink, and desktop mega-menu hover state.
  const [open, setOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);

  // Track vertical scroll position (passively, rAF-throttled) so the masthead shrinks past 20px.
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

  // Automatically collapse the mobile drawer and desktop mega-menu whenever the route changes.
  useEffect(() => {
    setOpen(false);
    setFeaturesOpen(false);
  }, [location.pathname]);

  // Prevent background page scrolling while the mobile navigation drawer is open,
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

  const featuresActive = location.pathname === "/features" || featuresOpen;
  // The drawer hangs from the bottom edge of the bar, so its offset follows the shrink.
  const drawerTop = isScrolled ? "top-14 md:top-16" : "top-16 md:top-20";

  // Shared masthead link styling: small uppercase, wide tracking, emerald index number.
  const mastheadLink = (isActive) =>
    `group inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.16em] no-underline transition-colors duration-200 ${
      isActive ? "text-on-surface" : "text-on-surface-variant hover:text-on-surface"
    }`;
  const mastheadIndex = (isActive) =>
    `font-mono text-[10px] font-normal tracking-normal transition-colors duration-200 ${
      isActive ? "text-primary" : "text-on-surface-muted group-hover:text-primary"
    }`;
  const mastheadLabel = (isActive) =>
    `underline decoration-2 underline-offset-[7px] transition-colors duration-200 ${
      isActive
        ? "decoration-primary"
        : "decoration-transparent group-hover:decoration-black/30"
    }`;

  return (
    <>
      {/* Fixed masthead: flat paper bar, emerald top rule, hairline bottom rule. Height-only shrink on scroll. */}
      <header className="fixed inset-x-0 top-0 z-50">
        <nav
          className={`w-full border-b border-t-[3px] border-t-primary bg-[#FBFAF7] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isScrolled
              ? "h-14 md:h-16 border-b-black/[0.18] shadow-[0_10px_30px_rgba(11,19,14,0.08)]"
              : "h-16 md:h-20 border-b-black/[0.12] shadow-[0_0px_0_rgba(11,19,14,0)]"
          }`}
        >
          <div className="mx-auto flex h-full w-full max-w-container items-center justify-between px-margin-mobile md:px-margin-desktop">
            {/* Left cluster: wordmark, then the numbered index of sections */}
            <div className="flex items-center gap-10 lg:gap-12">
              <Link to="/" className="shrink-0 no-underline" aria-label="ResidentOne home">
                <img
                  src="/logo-transparent.png"
                  alt="ResidentOne"
                  className="h-8 w-auto object-contain lg:h-9"
                />
              </Link>

              {/* Desktop section index (`lg+`; below that the mobile drawer takes over) */}
              <div className="hidden items-center gap-8 lg:flex">
                {/* Features with hover menu */}
                <div
                  className="relative"
                  onMouseEnter={() => setFeaturesOpen(true)}
                  onMouseLeave={() => setFeaturesOpen(false)}
                >
                  <Link to="/features" className={mastheadLink(featuresActive)}>
                    <span className={mastheadIndex(featuresActive)}>01</span>
                    <span className={mastheadLabel(featuresActive)}>Features</span>
                    <span
                      className={`material-symbols-outlined text-[16px] transition-transform duration-200 ${
                        featuresOpen ? "rotate-180 text-primary" : "text-on-surface-muted"
                      }`}
                    >
                      expand_more
                    </span>
                  </Link>

                  {/* Flat hover menu: ruled grid of numbered modules under a hard offset shadow */}
                  {featuresOpen && (
                    <div className="absolute left-0 top-full z-50 w-[560px] pt-4 animate-fade-slide-up">
                      <div className="border border-on-surface bg-[#FBFAF7] shadow-[6px_6px_0_#0B130E]">
                        <div className="flex items-center justify-between border-b border-black/[0.15] px-5 py-3">
                          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-on-surface-muted">
                            Platform modules
                          </span>
                          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                            Zero setup fee
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-px bg-black/[0.12]">
                          {FEATURE_DROPDOWN_MODULES.map((mod, i) => (
                            <Link
                              key={mod.title}
                              to={mod.to}
                              onClick={() => setFeaturesOpen(false)}
                              className="group block bg-[#FBFAF7] p-5 no-underline transition-colors duration-150 hover:bg-white"
                            >
                              <span className="flex items-center justify-between">
                                <span className="font-mono text-[11px] text-on-surface-muted transition-colors group-hover:text-primary">
                                  {pad2(i + 1)}
                                </span>
                                <span className="material-symbols-outlined text-[18px] text-on-surface-muted opacity-0 transition-all duration-150 group-hover:translate-x-0.5 group-hover:text-primary group-hover:opacity-100">
                                  arrow_outward
                                </span>
                              </span>
                              <span className="mt-3 block text-[15px] font-semibold leading-snug text-on-surface transition-colors group-hover:text-primary">
                                {mod.title}
                              </span>
                              <span className="mt-1 block text-[13px] leading-relaxed text-on-surface-variant line-clamp-2">
                                {mod.desc}
                              </span>
                            </Link>
                          ))}
                        </div>

                        <div className="flex items-center justify-between border-t border-black/[0.15] bg-white px-5 py-3.5">
                          <span className="text-[12px] text-on-surface-variant">
                            All 8+ modules included in every plan.
                          </span>
                          <Link
                            to="/features"
                            onClick={() => setFeaturesOpen(false)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary no-underline transition-colors hover:text-primary-hover"
                          >
                            <span>Explore all modules</span>
                            <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                          </Link>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Remaining sections, numbered 02-04 */}
                {navItems.map((item, i) => {
                  const isActive = location.pathname === item.to;
                  return (
                    <Link key={item.to} to={item.to} className={mastheadLink(isActive)}>
                      <span className={mastheadIndex(isActive)}>{pad2(i + 2)}</span>
                      <span className={mastheadLabel(isActive)}>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Right cluster: text link, hairline divider, then the square hard-shadow CTA */}
            <div className="hidden items-center gap-6 lg:flex">
              {isAuthenticated ? (
                <Link
                  to="/dashboard"
                  className="group inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.16em] text-on-surface no-underline transition-colors duration-200 hover:text-primary"
                >
                  <span>Dashboard</span>
                  <span className="material-symbols-outlined text-[15px] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                    arrow_outward
                  </span>
                </Link>
              ) : (
                <Link
                  to="/login"
                  className="group inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.16em] text-on-surface no-underline transition-colors duration-200 hover:text-primary"
                >
                  <span>Sign in</span>
                  <span className="material-symbols-outlined text-[15px] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                    arrow_outward
                  </span>
                </Link>
              )}
              <span aria-hidden="true" className="h-6 w-px bg-black/[0.15]" />
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  openSocietyModal();
                }}
                className="cursor-pointer whitespace-nowrap border border-primary-deep bg-primary px-5 py-3 text-[12px] font-bold uppercase tracking-[0.14em] text-white shadow-[3px_3px_0_#0B130E] transition-all duration-150 hover:-translate-y-px hover:bg-primary-hover active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                Create society
              </button>
            </div>

            {/* Below `lg`: compact square Create trigger and drawer toggle */}
            <div className="flex items-center gap-3 lg:hidden">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  openSocietyModal();
                }}
                aria-label="Create Society"
                className="cursor-pointer whitespace-nowrap border border-primary-deep bg-primary px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white shadow-[2px_2px_0_#0B130E] transition-all duration-150 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setOpen(!open)}
                aria-label={open ? "Close menu" : "Open menu"}
                aria-expanded={open}
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center border border-on-surface bg-[#FBFAF7] text-on-surface transition-colors active:bg-surface-container"
              >
                <span className="material-symbols-outlined text-[22px]">
                  {open ? "close" : "menu"}
                </span>
              </button>
            </div>
          </div>
        </nav>
      </header>

      {/* Flat mobile drawer backdrop (clicking outside dismisses the menu) */}
      {open && (
        <button
          aria-label="Close menu"
          onClick={() => setOpen(false)}
          className={`fixed inset-x-0 bottom-0 ${drawerTop} z-40 bg-[#0B130E]/40 lg:hidden`}
          tabIndex={-1}
        />
      )}

      {/* Mobile drawer: solid paper panel, ruled index rows, square actions */}
      <div
        className={`fixed left-0 w-full ${drawerTop} z-40 overflow-hidden border-b-2 border-on-surface bg-[#FBFAF7] transition-[max-height,opacity] duration-300 ease-out lg:hidden ${
          open ? "max-h-[560px] opacity-100" : "pointer-events-none max-h-0 opacity-0"
        }`}
        aria-hidden={!open}
      >
        <div className="px-margin-mobile">
          <nav className="flex flex-col">
            <Link
              to="/features"
              onClick={() => setOpen(false)}
              className={`flex items-center justify-between border-b border-black/[0.12] py-4 text-[13px] font-bold uppercase tracking-[0.18em] no-underline transition-colors ${
                location.pathname === "/features"
                  ? "text-primary"
                  : "text-on-surface hover:text-primary"
              }`}
            >
              <span className="flex items-baseline gap-3">
                <span
                  className={`font-mono text-[11px] font-normal tracking-normal ${
                    location.pathname === "/features" ? "text-primary" : "text-on-surface-muted"
                  }`}
                >
                  01
                </span>
                Features &amp; modules
              </span>
              <span className="material-symbols-outlined text-[18px] text-on-surface-muted">
                arrow_outward
              </span>
            </Link>

            {navItems.map((item, i) => {
              const isActive = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className={`flex items-center justify-between border-b border-black/[0.12] py-4 text-[13px] font-bold uppercase tracking-[0.18em] no-underline transition-colors ${
                    isActive ? "text-primary" : "text-on-surface hover:text-primary"
                  }`}
                >
                  <span className="flex items-baseline gap-3">
                    <span
                      className={`font-mono text-[11px] font-normal tracking-normal ${
                        isActive ? "text-primary" : "text-on-surface-muted"
                      }`}
                    >
                      {pad2(i + 2)}
                    </span>
                    {item.label}
                  </span>
                  <span className="material-symbols-outlined text-[18px] text-on-surface-muted">
                    arrow_outward
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="py-5">
            <div className="grid grid-cols-2 gap-3">
              {isAuthenticated ? (
                <Link
                  to="/dashboard"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center border border-on-surface py-3.5 text-[12px] font-bold uppercase tracking-[0.14em] text-on-surface no-underline transition-colors hover:bg-surface-container-low"
                >
                  Dashboard
                </Link>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center border border-on-surface py-3.5 text-[12px] font-bold uppercase tracking-[0.14em] text-on-surface no-underline transition-colors hover:bg-surface-container-low"
                >
                  Sign in
                </Link>
              )}
              <Link
                to="/register"
                onClick={() => setOpen(false)}
                className="flex items-center justify-center bg-on-surface py-3.5 text-[12px] font-bold uppercase tracking-[0.14em] text-white no-underline transition-colors hover:bg-primary-deep"
              >
                Join
              </Link>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                openSocietyModal();
              }}
              className="mt-3 w-full cursor-pointer border border-primary-deep bg-primary py-3.5 text-[12px] font-bold uppercase tracking-[0.14em] text-white shadow-[3px_3px_0_#0B130E] transition-all duration-150 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              Create society
            </button>
            <p className="mt-4 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-on-surface-muted">
              <span aria-hidden="true" className="h-1.5 w-1.5 bg-primary" />
              Trusted by 500+ societies
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
