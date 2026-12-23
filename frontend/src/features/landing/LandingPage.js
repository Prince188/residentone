/**
 * @file LandingPage.js
 * @description Primary public marketing homepage for ResidentOne.
 *
 * Layout follows one editorial idea — flat paper-white sections, a single emerald ink,
 * hairline dividers, left-aligned headlines and rectangular buttons — so the page reads
 * like a product built by people rather than a stack of decorative effects.
 *
 * Interactive State & User Flows:
 * - `activeTab` switches between the four `PRODUCT_MODULES` tabs and swaps the copy and
 *   the corresponding product panel.
 * - Primary CTAs funnel visitors to society creation (`/register`) and pricing (`/pricing`).
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import SEO from "../../components/SEO";
import CommunityIllustration from "./CommunityIllustration";

// Metadata for the four interactive module tabs (copy, benefits, and CTA link).
const PRODUCT_MODULES = [
  {
    id: "finance",
    title: "Maintenance & UPI",
    navLabel: "Maintenance & UPI",
    tag: "Automated society finances",
    icon: "payments",
    headline: "Dues collection without the manual follow-up",
    description: "Generate monthly invoices automatically and collect via UPI, cards or netbanking. Money settles into the society's current account, and receipts go out the moment a payment lands.",
    benefits: [
      "Auto-generated invoices with wing, flat number & custom line items",
      "WhatsApp & SMS payment links with dynamic UPI QR codes",
      "No manual bank reconciliation — receipts issue instantly",
      "Configurable late-fee rules with a grace period",
    ],
    ctaText: "Explore billing features",
    ctaLink: "/features",
  },
  {
    id: "gate",
    title: "Gate Security & Passes",
    navLabel: "Gate Security",
    tag: "The gate, on a tablet",
    icon: "shield_person",
    headline: "Two-tap visitor approvals at Gate 1",
    description: "Replace the paper guard register with a touch-friendly console. Residents pre-approve guests and deliveries, and know the moment someone arrives.",
    benefits: [
      "Guest pre-approvals with 4-digit PIN / QR entry passes",
      "One-tap delivery “Leave at Gate” verification with photo proof",
      "Daily staff attendance for maids, drivers and cooks",
      "Guard-to-resident audio intercom over the internet, no wiring",
    ],
    ctaText: "Explore gate security",
    ctaLink: "/features",
  },
  {
    id: "accounting",
    title: "Audit Ledgers & AGM",
    navLabel: "Audit & AGM Ledgers",
    tag: "For the treasurer and the CA",
    icon: "account_balance",
    headline: "Books that are ready before the AGM notice goes out",
    description: "Treasurer, committee and Chartered Accountant see the same numbers: clean income and expenditure statements, vendor AMC logs and verified dues reports.",
    benefits: [
      "Live income vs expenditure statement with category breakdown",
      "Sinking fund, repair reserve and investment deposit tracking",
      "One-click Excel & PDF export formatted for statutory audit",
      "Resident ledger access that ends billing disputes",
    ],
    ctaText: "View accounting modules",
    ctaLink: "/features",
  },
  {
    id: "helpdesk",
    title: "Helpdesk & Amenities",
    navLabel: "Helpdesk & Amenities",
    tag: "Complaints and bookings",
    icon: "support_agent",
    headline: "Complaints that get closed, amenities that don't double-book",
    description: "Residents raise plumbing, electrical or lift complaints with photos, and book the clubhouse or tennis court in seconds — no WhatsApp threads needed.",
    benefits: [
      "Ticket routing to facility managers with SLA deadlines",
      "Clubhouse & party hall calendar with automatic conflict blocking",
      "Deposit and advance fee collection built into each booking",
      "Official committee notices with read receipts",
    ],
    ctaText: "Explore community features",
    ctaLink: "/features",
  },
];

// Three-step onboarding flow rendered in the "How it works" section.
const steps = [
  {
    n: "01",
    title: "Onboard your society",
    desc: "Upload wings, flats and the resident directory, then invite homeowners and tenants with secure links.",
    icon: "upload_file",
  },
  {
    n: "02",
    title: "Configure & automate",
    desc: "Set monthly maintenance rules, add gate guards and define amenity booking slots.",
    icon: "tune",
  },
  {
    n: "03",
    title: "Run daily life",
    desc: "Residents pay dues, approve visitors, book amenities and vote on community initiatives from their phones.",
    icon: "sentiment_satisfied",
  },
];

// Platform facts shown in the full-width emerald band.
const platformFacts = [
  { title: "Zero setup fee", note: "No hidden charges, ever" },
  { title: "Every module included", note: "In every plan" },
  { title: "UPI & cards via Cashfree", note: "Auto-receipt on payment" },
  { title: "Onboarding with you", note: "WhatsApp and phone support" },
];

// Old way vs ResidentOne rows shown in the comparison section.
const COMPARISON_ROWS = [
  {
    area: "Maintenance",
    oldWay: "Calling and messaging residents one by one, then matching screenshots to bank entries.",
    newWay: "Auto-generated invoices with UPI links and an instant receipt the moment money lands.",
  },
  {
    area: "Gate entries",
    oldWay: "A paper register at the gate and a phone call to the flat for every visitor.",
    newWay: "Pre-approved passes and a two-tap guard console, with residents notified on arrival.",
  },
  {
    area: "Complaints",
    oldWay: "Messages lost in the group chat, with nobody sure who is fixing what.",
    newWay: "Tickets routed to the right person with SLA deadlines and a visible status.",
  },
  {
    area: "Community decisions",
    oldWay: "Notices pinned to the board and long arguments on WhatsApp.",
    newWay: "Official notices with read receipts, polls and secret ballots.",
  },
  {
    area: "Accounts",
    oldWay: "A spreadsheet updated the night before the AGM, chasing every bill.",
    newWay: "Live ledgers, AMC expense logs and one-click Excel exports for the auditor.",
  },
];

// JSON-LD structured data describing the homepage and SoftwareApplication entity.
const landingSchema = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: "ResidentOne — Modern Residential Society & Apartment Management Platform",
  description: "Streamline society maintenance, enhance gate security with digital visitor passes, and simplify community communication.",
  url: "https://residentone.app/",
  mainEntity: {
    "@type": "SoftwareApplication",
    name: "ResidentOne",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web, iOS, Android",
  },
};

export default function LandingPage() {
  // Index of the selected tab in the platform section.
  const [activeTab, setActiveTab] = useState(0);

  const activeModule = PRODUCT_MODULES[activeTab];

  return (
    <div className="bg-white">
      <SEO
        title="Smart Society & Apartment Management Platform"
        description="Streamline maintenance requests, automate billing with UPI, enhance gate security with visitor approvals, and unite your residential community with ResidentOne."
        keywords={[
          "residential society management",
          "apartment billing system",
          "housing society app",
          "visitor gate management",
          "resident communication platform",
          "society maintenance collection",
        ]}
        canonicalPath="/"
        schema={landingSchema}
      />

      {/* Hero: soft emerald mist, left-aligned copy, hand-drawn society illustration */}
      <header
        className="border-b border-black/[0.08]"
        style={{
          background:
            "radial-gradient(ellipse at 84% 24%, #e1eee4 0%, transparent 48%), #f4f6f5",
        }}
      >
        <div className="mx-auto grid max-w-container grid-cols-1 items-center gap-10 px-4 pb-12 pt-12 sm:px-6 md:px-8 md:pb-16 md:pt-14 lg:grid-cols-12 lg:gap-8">
          <div className="flex flex-col items-start lg:col-span-6">
            <p className="flex items-center gap-3 text-sm font-semibold text-primary">
              <span aria-hidden="true" className="h-px w-7 bg-primary" />
              Housing society management
            </p>

            <h1 className="mt-5 font-display text-[clamp(30px,9vw,40px)] font-bold leading-[1.06] tracking-[-0.03em] text-on-surface sm:text-[54px] lg:text-[62px]">
              Dues collected.
              <br />
              Visitors verified.
              <br />
              <span className="text-primary">Books audit-ready.</span>
            </h1>

            <p className="mt-6 max-w-[34rem] text-[17px] leading-[1.65] text-on-surface-variant">
              One place for maintenance billing, gate entries, complaints, notices and society
              accounts — built for Indian housing societies and the committees that run them.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
              <Link
                to="/register"
                className="group inline-flex items-center gap-2 rounded bg-primary px-6 py-3.5 text-sm font-semibold text-white no-underline transition-colors hover:bg-primary-hover"
              >
                <span>Create your society</span>
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[18px] transition-transform duration-150 group-hover:translate-x-0.5"
                >
                  arrow_forward
                </span>
              </Link>
              <Link
                to="/pricing"
                className="group inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface no-underline underline-offset-4 transition-colors hover:text-primary hover:underline"
              >
                <span>See plans &amp; pricing</span>
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[16px] text-primary transition-transform duration-150 group-hover:translate-x-0.5"
                >
                  arrow_outward
                </span>
              </Link>
            </div>

            <p className="mt-8 text-[13px] text-on-surface-muted">
              No setup fee · Every module included · UPI payments via Cashfree
            </p>
          </div>

          {/* Right column: hand-drawn illustration of a day at the society */}
          <div className="flex justify-center lg:col-span-6">
            <CommunityIllustration />
          </div>
        </div>

        {/* Three quiet platform facts at the bottom of the hero */}
        <div className="mx-auto max-w-container px-4 sm:px-6 md:px-8">
          <div className="flex flex-wrap items-center justify-center gap-x-9 gap-y-2 border-t border-black/[0.08] py-5 text-[13px] font-semibold text-on-surface-variant">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-primary">
                payments
              </span>
              UPI receipts
            </span>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-primary">
                badge
              </span>
              Digital visitor passes
            </span>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-primary">
                receipt_long
              </span>
              AGM-ready ledgers
            </span>
          </div>
        </div>
      </header>

      {/* Old way vs ResidentOne: two-column comparison on hairline rows */}
      <section className="border-b border-black/[0.08] bg-white py-16 md:py-24">
        <div className="mx-auto max-w-container px-4 sm:px-6 md:px-8">
          <div className="grid gap-6 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <p className="flex items-center gap-3 text-sm font-semibold text-primary">
                <span aria-hidden="true" className="h-px w-7 bg-primary" />
                The process
              </p>
              <h2 className="mt-4 font-display text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-on-surface md:text-[42px]">
                Stop running the society on phone calls and paper registers.
              </h2>
            </div>
            <p className="text-body-md leading-relaxed text-on-surface-variant md:col-span-5 md:justify-self-end">
              Most committees juggle a guard register, a WhatsApp group, a spreadsheet and a bank
              statement. ResidentOne puts all four in one place.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-0 md:grid-cols-2">
            {/* Old way */}
            <div className="border-t border-black/[0.12] py-8 md:pr-10">
              <h3 className="text-sm font-semibold text-on-surface-muted">The old way</h3>
              <ul className="mt-4 divide-y divide-black/[0.06]">
                {COMPARISON_ROWS.map((row) => (
                  <li key={row.area} className="flex items-start gap-3 py-4">
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined mt-px shrink-0 text-[18px] text-on-surface-muted"
                    >
                      close
                    </span>
                    <span className="text-body-sm leading-snug text-on-surface-variant">
                      <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-on-surface-muted">
                        {row.area}
                      </span>
                      <span className="mt-1 block">{row.oldWay}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* With ResidentOne */}
            <div className="rounded-md border border-primary/15 bg-primary-light/50 px-6 py-8 md:px-9">
              <h3 className="text-sm font-semibold text-primary">With ResidentOne</h3>
              <ul className="mt-4 divide-y divide-primary/10">
                {COMPARISON_ROWS.map((row) => (
                  <li key={row.area} className="flex items-start gap-3 py-4">
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined mt-px shrink-0 text-[18px] text-primary"
                    >
                      check
                    </span>
                    <span className="text-body-sm leading-snug text-on-surface">
                      <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-primary/70">
                        {row.area}
                      </span>
                      <span className="mt-1 block">{row.newWay}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Platform modules: vertical text tabs and a flat hairline panel */}
      <section className="border-b border-black/[0.08] bg-white py-16 md:py-24">
        <div className="mx-auto max-w-container px-4 sm:px-6 md:px-8">
          <div className="grid gap-6 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <p className="flex items-center gap-3 text-sm font-semibold text-primary">
                <span aria-hidden="true" className="h-px w-7 bg-primary" />
                Inside the platform
              </p>
              <h2 className="mt-4 font-display text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-on-surface md:text-[42px]">
                Built for everyone who runs the society.
              </h2>
            </div>
            <p className="text-body-md leading-relaxed text-on-surface-variant md:col-span-5 md:justify-self-end">
              The resident paying maintenance, the guard at Gate 1, the treasurer preparing for the
              AGM — each gets the screens they actually need.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Tab rail: underline tabs on mobile, left-rule tabs on desktop */}
            <div className="flex gap-1 overflow-x-auto border-b border-black/[0.10] lg:col-span-3 lg:flex-col lg:gap-0 lg:overflow-visible lg:border-b-0 lg:border-l lg:border-black/[0.10]">
              {PRODUCT_MODULES.map((m, idx) => {
                const isActive = activeTab === idx;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setActiveTab(idx)}
                    aria-pressed={isActive}
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-2.5 whitespace-nowrap border-b-2 px-4 py-3 text-left text-body-sm transition-colors lg:-ml-px lg:w-full lg:border-b-0 lg:border-l-2 lg:py-3.5 ${
                      isActive
                        ? "border-primary font-semibold text-primary"
                        : "border-transparent font-medium text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[19px]">
                      {m.icon}
                    </span>
                    <span>{m.navLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Active module panel */}
            <div className="rounded-md border border-black/[0.08] bg-white p-6 sm:p-8 lg:col-span-9 lg:p-10">
              <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
                <div className="lg:col-span-5">
                  <p className="flex items-center gap-2 text-xs font-semibold text-primary">
                    <span aria-hidden="true" className="material-symbols-outlined text-[17px]">
                      {activeModule.icon}
                    </span>
                    {activeModule.tag}
                  </p>
                  <h3 className="mt-3 font-display text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-on-surface sm:text-[30px]">
                    {activeModule.headline}
                  </h3>
                  <p className="mt-4 text-body-sm leading-relaxed text-on-surface-variant">
                    {activeModule.description}
                  </p>

                  <ul className="mt-6 space-y-2.5">
                    {activeModule.benefits.map((benefit) => (
                      <li
                        key={benefit}
                        className="flex items-start gap-2.5 text-body-sm leading-snug text-on-surface"
                      >
                        <span
                          aria-hidden="true"
                          className="material-symbols-outlined mt-px shrink-0 text-[17px] text-primary"
                        >
                          check
                        </span>
                        <span>{benefit}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    to={activeModule.ctaLink}
                    className="mt-8 inline-flex items-center gap-1.5 text-body-sm font-semibold text-primary underline-offset-4 transition-colors hover:underline"
                  >
                    <span>{activeModule.ctaText}</span>
                    <span aria-hidden="true" className="material-symbols-outlined text-[17px]">
                      arrow_forward
                    </span>
                  </Link>
                </div>

                {/* Product panel for the selected module */}
                <div className="lg:col-span-7">
                  {activeModule.id === "finance" && (
                    <div className="rounded-md border border-slate-800 bg-slate-900 p-5 text-white sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                        <div className="flex items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="material-symbols-outlined text-[22px] text-emerald-400"
                          >
                            receipt_long
                          </span>
                          <div>
                            <div className="text-xs font-bold text-slate-100">
                              Monthly Dues Auto-Invoice
                            </div>
                            <div className="text-[11px] text-slate-400">
                              #INV-2026-11-042 • Flat B-402
                            </div>
                          </div>
                        </div>
                        <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          PAID via UPI
                        </span>
                      </div>

                      <div className="mt-4 space-y-2 text-xs">
                        <div className="flex justify-between border-b border-slate-800/80 py-1.5 text-slate-300">
                          <span>Society Maintenance (Flat B-402)</span>
                          <span className="font-semibold text-white">₹1,800.00</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-800/80 py-1.5 text-slate-300">
                          <span>Lift AMC &amp; DG Backup Surcharge</span>
                          <span className="font-semibold text-white">₹350.00</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-800/80 py-1.5 text-slate-300">
                          <span>Water Cess &amp; Borewell AMC</span>
                          <span className="font-semibold text-white">₹200.00</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-800/80 py-1.5 text-slate-300">
                          <span>Sinking Fund Mandatory Allocation</span>
                          <span className="font-semibold text-white">₹150.00</span>
                        </div>
                        <div className="flex justify-between pt-2 text-sm font-bold text-white">
                          <span>Total Settled</span>
                          <span className="font-display text-base text-emerald-400">₹2,500.00</span>
                        </div>
                      </div>

                      <div className="mt-5 flex flex-col justify-between gap-3 border-t border-slate-800 pt-4 text-[11px] text-slate-400 sm:flex-row sm:items-center">
                        <div className="flex items-center gap-1.5">
                          <span
                            aria-hidden="true"
                            className="material-symbols-outlined text-[16px] text-emerald-400"
                          >
                            verified
                          </span>
                          <span>Settled directly to HDFC Society A/C #...8812</span>
                        </div>
                        <button
                          type="button"
                          className="inline-flex w-fit items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-200 transition-colors hover:bg-slate-700"
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[14px]">
                            download
                          </span>
                          <span>Download PDF Receipt</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {activeModule.id === "gate" && (
                    <div className="rounded-md border border-black/[0.08] bg-white p-5 sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] pb-3.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="material-symbols-outlined text-[22px] text-primary"
                          >
                            shield
                          </span>
                          <div>
                            <div className="text-xs font-bold text-on-surface">
                              Gate 1 Guard Console
                            </div>
                            <div className="text-[11px] text-on-surface-muted">
                              Security Guard: Suresh P. (Terminal #1)
                            </div>
                          </div>
                        </div>
                        <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Shift active
                        </span>
                      </div>

                      <div className="mt-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-3 rounded-md border border-black/[0.06] bg-surface-container/60 p-3">
                          <div className="flex items-center gap-3">
                            <span
                              aria-hidden="true"
                              className="material-symbols-outlined text-[19px] text-amber-700"
                            >
                              local_shipping
                            </span>
                            <div>
                              <div className="text-xs font-bold text-on-surface">
                                Amazon Logistics • Delivery
                              </div>
                              <div className="text-[11px] text-on-surface-variant">
                                Rajesh Kumar (Pass #8291) • Flat B-402
                              </div>
                            </div>
                          </div>
                          <span className="shrink-0 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Pre-approved
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-3 rounded-md border border-black/[0.06] bg-surface-container/60 p-3">
                          <div className="flex items-center gap-3">
                            <span
                              aria-hidden="true"
                              className="material-symbols-outlined text-[19px] text-sky-700"
                            >
                              directions_car
                            </span>
                            <div>
                              <div className="text-xs font-bold text-on-surface">
                                Guest: Amit V. (White City)
                              </div>
                              <div className="text-[11px] text-on-surface-variant">
                                DL-3C-8912 • Intercom calling Flat C-104
                              </div>
                            </div>
                          </div>
                          <span className="shrink-0 rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                            Audio intercom
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-3 rounded-md border border-black/[0.06] bg-surface-container/60 p-3">
                          <div className="flex items-center gap-3">
                            <span
                              aria-hidden="true"
                              className="material-symbols-outlined text-[19px] text-purple-700"
                            >
                              badge
                            </span>
                            <div>
                              <div className="text-xs font-bold text-on-surface">
                                Rukmini (Housekeeper #14)
                              </div>
                              <div className="text-[11px] text-on-surface-variant">
                                Biometric entry logged at 08:30 AM
                              </div>
                            </div>
                          </div>
                          <span className="shrink-0 rounded border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
                            Inside society
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeModule.id === "accounting" && (
                    <div className="rounded-md border border-black/[0.08] bg-white p-5 sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] pb-3.5">
                        <div>
                          <div className="text-xs font-bold text-on-surface">
                            Annual Society Financial Health
                          </div>
                          <div className="text-[11px] text-on-surface-muted">
                            FY 2026–27 Statutory Audit Ledger
                          </div>
                        </div>
                        <span className="flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <span aria-hidden="true" className="material-symbols-outlined text-[13px]">
                            verified
                          </span>
                          AGM ready
                        </span>
                      </div>

                      <div className="my-4 grid grid-cols-3 gap-2.5">
                        <div className="rounded-md border border-black/[0.06] bg-surface p-3">
                          <div className="text-[10px] font-semibold uppercase text-on-surface-muted">
                            Collections
                          </div>
                          <div className="mt-0.5 font-display text-base font-bold text-emerald-700 sm:text-lg">
                            ₹ 28.45 L
                          </div>
                          <div className="text-[10px] font-medium text-emerald-600">
                            96.4% on-time
                          </div>
                        </div>
                        <div className="rounded-md border border-black/[0.06] bg-surface p-3">
                          <div className="text-[10px] font-semibold uppercase text-on-surface-muted">
                            Sinking Fund
                          </div>
                          <div className="mt-0.5 font-display text-base font-bold text-on-surface sm:text-lg">
                            ₹ 12.50 L
                          </div>
                          <div className="text-[10px] font-medium text-primary">
                            Bank FD verified
                          </div>
                        </div>
                        <div className="rounded-md border border-black/[0.06] bg-surface p-3">
                          <div className="text-[10px] font-semibold uppercase text-on-surface-muted">
                            Overdue Dues
                          </div>
                          <div className="mt-0.5 font-display text-base font-bold text-rose-600 sm:text-lg">
                            ₹ 1.05 L
                          </div>
                          <div className="text-[10px] font-medium text-rose-600">Down 78% YoY</div>
                        </div>
                      </div>

                      <div className="space-y-2 text-xs">
                        <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">
                          Major monthly society AMC contracts
                        </div>
                        <div className="flex justify-between border-b border-black/[0.06] py-1 text-on-surface-variant">
                          <span>Security Agency Contract (6 Guards, 24/7)</span>
                          <span className="font-semibold text-on-surface">₹1,20,000 / mo</span>
                        </div>
                        <div className="flex justify-between border-b border-black/[0.06] py-1 text-on-surface-variant">
                          <span>Otis Elevator Comprehensive AMC (4 Lifts)</span>
                          <span className="font-semibold text-on-surface">₹24,500 / mo</span>
                        </div>
                        <div className="flex justify-between py-1 text-on-surface-variant">
                          <span>DG Generator Diesel &amp; Backup Maintenance</span>
                          <span className="font-semibold text-on-surface">₹18,200 / mo</span>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-3 text-xs">
                        <span className="text-[11px] text-on-surface-muted">
                          One-click export for the CA audit
                        </span>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 rounded-md border border-primary/20 bg-primary-light px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary-fixed/40"
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[15px]">
                            file_download
                          </span>
                          <span>CA Audit Pack (.xlsx)</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {activeModule.id === "helpdesk" && (
                    <div className="rounded-md border border-black/[0.08] bg-white p-5 sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] pb-3.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="material-symbols-outlined text-[22px] text-primary"
                          >
                            handyman
                          </span>
                          <div>
                            <div className="text-xs font-bold text-on-surface">
                              Helpdesk &amp; Resident Services
                            </div>
                            <div className="text-[11px] text-on-surface-muted">
                              Real-time SLAs and conflict-free bookings
                            </div>
                          </div>
                        </div>
                        <span className="rounded border border-black/[0.08] bg-surface px-2 py-0.5 text-[10px] font-semibold text-on-surface-variant">
                          No WhatsApp threads
                        </span>
                      </div>

                      <div className="mt-4 space-y-2.5">
                        <div className="rounded-md border border-black/[0.06] bg-surface-container/60 p-3">
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-on-surface">
                              Ticket #184: Wing B Passenger Lift Sensor
                            </span>
                            <span className="shrink-0 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                              In progress
                            </span>
                          </div>
                          <div className="text-[11px] text-on-surface-variant">
                            Assigned to Otis AMC technician • SLA target: 2h remaining
                          </div>
                        </div>

                        <div className="rounded-md border border-emerald-200/70 bg-emerald-50/60 p-3">
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-950">
                              <span
                                aria-hidden="true"
                                className="material-symbols-outlined text-[15px] text-emerald-700"
                              >
                                celebration
                              </span>
                              Clubhouse Banquet Hall Reservation
                            </span>
                            <span className="shrink-0 rounded border border-emerald-200 bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                              Confirmed
                            </span>
                          </div>
                          <div className="text-[11px] text-emerald-800">
                            Flat A-201 • Saturday 6:00 PM – 10:00 PM • ₹5,000 refundable deposit paid
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform facts: full-width deep emerald band with four quiet columns */}
      <section className="bg-primary-dark text-white">
        <div className="mx-auto grid max-w-container grid-cols-2 gap-x-8 gap-y-9 px-4 py-14 sm:px-6 md:px-8 md:py-16 lg:grid-cols-4 lg:gap-x-0">
          {platformFacts.map((fact, i) => (
            <div
              key={fact.title}
              className={
                i === 0
                  ? "lg:pr-8"
                  : "lg:border-l lg:border-white/15 lg:pl-8 lg:pr-8"
              }
            >
              <p className="font-display text-[20px] font-bold leading-snug tracking-[-0.01em] md:text-[23px]">
                {fact.title}
              </p>
              <p className="mt-1.5 text-xs font-medium text-emerald-200/75">{fact.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works: numbered columns separated by top rules, no cards */}
      <section className="border-b border-black/[0.08] bg-surface py-16 md:py-24">
        <div className="mx-auto max-w-container px-4 sm:px-6 md:px-8">
          <div className="grid gap-6 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <p className="flex items-center gap-3 text-sm font-semibold text-primary">
                <span aria-hidden="true" className="h-px w-7 bg-primary" />
                Getting started
              </p>
              <h2 className="mt-4 font-display text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-on-surface md:text-[42px]">
                Live in three steps.
              </h2>
            </div>
            <p className="text-body-md leading-relaxed text-on-surface-variant md:col-span-5">
              Most committees finish setup in an afternoon. We help import your wings and flats,
              then residents join from a link.
            </p>
          </div>

          <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-12">
            {steps.map((step) => (
              <div key={step.n} className="border-t border-black/[0.14] pt-6">
                <div className="flex items-center justify-between text-xs font-semibold text-primary">
                  <span>Step {step.n}</span>
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-[20px] text-on-surface-muted"
                  >
                    {step.icon}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-xl font-bold tracking-[-0.01em] text-on-surface">
                  {step.title}
                </h3>
                <p className="mt-2 text-body-sm leading-relaxed text-on-surface-variant">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA: flat emerald band, left-aligned headline and actions */}
      <section className="bg-primary-dark text-white">
        <div className="mx-auto grid max-w-container gap-10 px-4 py-16 sm:px-6 md:grid-cols-12 md:items-end md:px-8 md:py-24">
          <div className="md:col-span-7">
            <p className="flex items-center gap-3 text-sm font-semibold text-emerald-300">
              <span aria-hidden="true" className="h-px w-7 bg-emerald-300" />
              Ready when you are
            </p>
            <h2 className="mt-5 max-w-2xl font-display text-[34px] font-bold leading-[1.06] tracking-[-0.03em] text-white md:text-[48px]">
              Ready to move your society off the WhatsApp group?
            </h2>
          </div>
          <div className="md:col-span-5">
            <p className="max-w-md text-[15px] leading-relaxed text-white/70">
              Maintenance, gate security and committee work in one place. Create your society now
              and invite residents the same day.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link
                to="/register"
                className="group inline-flex items-center gap-2 rounded bg-white px-6 py-3.5 text-sm font-semibold text-primary-dark no-underline transition-colors hover:bg-emerald-50"
              >
                <span>Create your society</span>
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[18px] transition-transform duration-150 group-hover:translate-x-0.5"
                >
                  arrow_forward
                </span>
              </Link>
              <Link
                to="/pricing"
                className="text-sm font-semibold text-white underline decoration-white/35 underline-offset-4 transition-colors hover:decoration-white"
              >
                See plans &amp; pricing
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
