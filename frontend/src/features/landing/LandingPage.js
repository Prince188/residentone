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
import {
  CrossedWord,
  HandCircle,
  HandNote,
  HandTick,
  ScribbleUnderline,
  Stamp,
} from "../../components/PencilNotes";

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

// Role-switcher stories: the same society, seen from four different chairs.
const ROLES = [
  {
    id: "secretary",
    label: "Secretary",
    icon: "record_voice_over",
    headline: "One official place to announce things",
    intro:
      "The secretary is the society's memory. Notices, meeting decisions and follow-ups stop living in one person's WhatsApp thread.",
    painLine: "“We pinned it, forwarded it, announced it twice — half the wing still missed it.”",
    points: [
      "Publish notices and see exactly which flats have read them",
      "Keep announcements, decisions and documents in one searchable place",
      "Run polls and ballots instead of collecting \"yes\" messages in a group chat",
    ],
    note: "the read-receipt bit alone ends most arguments",
  },
  {
    id: "treasurer",
    label: "Treasurer",
    icon: "account_balance_wallet",
    headline: "Who paid, who hasn't — no spreadsheet archaeology",
    intro:
      "Collections, receipts and expenses sit in one ledger that matches the bank. Month-end stops being a screenshot-matching exercise.",
    painLine: "“By the 10th I was matching payment screenshots to the bank statement. Again.”",
    points: [
      "UPI payments settle to the society account with instant receipts",
      "See collections, dues and expenses in one live view",
      "Export a clean pack for the CA and the AGM whenever asked",
    ],
    note: "this is the screen opened every Monday",
  },
  {
    id: "guard",
    label: "Guard at Gate 1",
    icon: "shield_person",
    headline: "A register that works in a hurry, at night, in the rain",
    intro:
      "The gate console is built for thumbs and tired eyes: pre-approved visitors, big buttons, and a call to the flat when someone arrives.",
    painLine: "“Paper register, calling the flat, waiting… the queue behind is honking.”",
    points: [
      "Pre-approved guests and deliveries with QR / PIN passes",
      "Two-tap entry with a photo for leave-at-gate deliveries",
      "Call the flat from the console — no separate intercom wiring",
    ],
    note: "big buttons on purpose",
  },
  {
    id: "resident",
    label: "Resident",
    icon: "home",
    headline: "Pay, approve, book, complain — without calling the office",
    intro:
      "Everything a resident actually does in a week, in one place on their phone. No chasing the maintenance clerk, no \"did you see my message?\"",
    painLine: "“I found out about the water shutdown from the plumber.”",
    points: [
      "Pay maintenance by UPI and get the receipt instantly",
      "Approve a visitor before they reach the gate",
      "Raise a complaint with a photo and follow it to closure",
    ],
    note: "the pass is ready before guests reach the gate",
  },
];

// Interactive demo scenes shown in the tappable phone.
const DEMO_SCENES = [
  {
    id: "visitor",
    label: "Approve a visitor",
    icon: "how_to_reg",
    desc: "A guest arrives. The resident approves from their phone; the guard sees it instantly.",
  },
  {
    id: "billing",
    label: "Pay maintenance",
    icon: "payments",
    desc: "One invoice, one UPI payment, one instant receipt.",
  },
  {
    id: "complaint",
    label: "Fix a complaint",
    icon: "handyman",
    desc: "Photo complaint routed to the right person, followed to closure.",
  },
  {
    id: "notice",
    label: "Publish a notice",
    icon: "campaign",
    desc: "The secretary publishes once and watches the reads come in.",
  },
];

// One ordinary day, hour by hour.
const DAY_TIMELINE = [
  {
    time: "06:30",
    who: "Guard on duty",
    icon: "wb_sunny",
    title: "The morning visitors are already sorted",
    desc: "Two pre-approved guests and a milk delivery show passes at the console. No register, no phone call to the flat.",
  },
  {
    time: "08:15",
    who: "Resident, B-402",
    icon: "payments",
    title: "Maintenance paid before the lift reaches the ground floor",
    desc: "₹2,500 by UPI. The receipt lands in the app and on WhatsApp before the coffee is poured.",
  },
  {
    time: "10:30",
    who: "Secretary",
    icon: "campaign",
    title: "\"Water off Sunday, 9–11 AM\" — published once",
    desc: "Tank cleaning notice goes out. By lunch, 142 of 180 flats have read it. The rest get a gentle nudge.",
  },
  {
    time: "13:00",
    who: "Treasurer",
    icon: "account_balance",
    title: "Collection day, minus the collection chase",
    desc: "96% collected with zero reminder calls. The ledger already matches the bank entry from the morning.",
  },
  {
    time: "16:45",
    who: "Helpdesk",
    icon: "handyman",
    title: "Leaky tap in B-402, closed with a photo",
    desc: "The plumber marked it done at 4:15. The resident got the update without asking anyone twice.",
  },
  {
    time: "19:30",
    who: "A family in A-201",
    icon: "celebration",
    title: "Clubhouse booked for Saturday",
    desc: "Party hall reserved, deposit collected, slot blocked. Nobody else can double-book it.",
  },
];

// Committee voices, written from the frustrations societies describe every week.
const VOICES = [
  {
    role: "The Secretary",
    society: "the Monday announcement problem",
    quote:
      "We announced it in the group, pinned it, and announced it again. Half the wing still said they never saw it.",
    rotate: "-rotate-1",
  },
  {
    role: "The Treasurer",
    society: "the 10th-of-the-month ritual",
    quote:
      "By the 10th, I was matching payment screenshots to the bank statement with a highlighter. Every month. Again.",
    rotate: "rotate-1",
  },
  {
    role: "The Resident",
    society: "the gate-side phone call",
    quote:
      "My parents don't call the guard anymore. The pass is on my phone before our guests even reach the gate.",
    rotate: "-rotate-[0.5deg]",
  },
];

// JSON-LD structured data describing the homepage and SoftwareApplication entity.
const landingSchema = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: "ResidentOne — Modern Residential Society & Apartment Management Platform",
  description: "Streamline society maintenance, enhance gate security with digital visitor passes, and simplify community communication.",
  url: "https://www.residentone.in/",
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
  // Selected role in the "four chairs" switcher.
  const [activeRole, setActiveRole] = useState(0);
  // Interactive phone demo: chosen scene plus each mini-action's state.
  const [demoScene, setDemoScene] = useState("visitor");
  const [visitorApproved, setVisitorApproved] = useState(false);
  const [billPaid, setBillPaid] = useState(false);
  const [complaintStep, setComplaintStep] = useState(0);
  const [noticePublished, setNoticePublished] = useState(false);

  const activeModule = PRODUCT_MODULES[activeTab];
  const role = ROLES[activeRole];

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
              <span className="text-primary">
                Books <ScribbleUnderline>audit-ready</ScribbleUnderline>.
              </span>
            </h1>

            <p className="mt-6 max-w-[34rem] text-[17px] leading-[1.65] text-on-surface-variant">
              One place for maintenance billing, gate entries, complaints, notices and society
              accounts — built for <span className="marker-highlight">Indian housing societies</span> and the committees that run them.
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
                Stop running the society on phone calls and{" "}
                <ScribbleUnderline>paper registers</ScribbleUnderline>.
              </h2>
            </div>
            <p className="text-body-md leading-relaxed text-on-surface-variant md:col-span-5 md:justify-self-end">
              Most committees juggle a guard register,{" "}
              <CrossedWord correction="one register">a WhatsApp group</CrossedWord>, a spreadsheet
              and a bank statement. ResidentOne{" "}
              <span className="marker-highlight">puts all four in one place</span>.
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
              <HandNote text="the spreadsheet bit is the worst, honestly" className="mt-5 -rotate-2" />
            </div>

            {/* With ResidentOne */}
            <div className="rounded-md border border-primary/15 bg-primary-light/50 px-6 py-8 md:px-9">
              <h3 className="text-sm font-semibold text-primary">With ResidentOne</h3>
              <ul className="mt-4 divide-y divide-primary/10">
                {COMPARISON_ROWS.map((row) => (
                  <li key={row.area} className="flex items-start gap-3 py-4">
                    <HandTick className="mt-0.5" />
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

      {/* Four chairs: the same society seen by the people who run it */}
      <section className="border-b border-black/[0.08] bg-white py-16 md:py-24">
        <div className="mx-auto max-w-container px-4 sm:px-6 md:px-8">
          <div className="grid gap-6 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <p className="flex items-center gap-3 text-sm font-semibold text-primary">
                <span aria-hidden="true" className="h-px w-7 bg-primary" />
                Pick your chair
              </p>
              <h2 className="mt-4 font-display text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-on-surface md:text-[42px]">
                Same society. Four very <ScribbleUnderline>different Mondays</ScribbleUnderline>.
              </h2>
            </div>
            <div className="md:col-span-5 md:justify-self-end">
              <p className="text-body-md leading-relaxed text-on-surface-variant">
                Choose the hat you wear on committee day. The problems — and the screens that fix
                them — change completely.
              </p>
              <HandNote text="go on, pick yours" className="mt-3 -rotate-2" />
            </div>
          </div>

          {/* Role rail */}
          <div
            role="tablist"
            aria-label="Choose a role"
            className="mt-10 flex gap-1 overflow-x-auto border-b border-black/[0.10] lg:grid lg:grid-cols-4 lg:overflow-visible"
          >
            {ROLES.map((r, idx) => {
              const isActive = activeRole === idx;
              return (
                <button
                  key={r.id}
                  role="tab"
                  aria-selected={isActive}
                  type="button"
                  onClick={() => setActiveRole(idx)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-2.5 whitespace-nowrap border-b-2 px-4 py-3 text-body-sm transition-colors ${
                    isActive
                      ? "border-primary font-semibold text-primary"
                      : "border-transparent font-medium text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[19px]">
                    {r.icon}
                  </span>
                  <span>{r.label}</span>
                </button>
              );
            })}
          </div>

          {/* Role story panel */}
          <div className="grid grid-cols-1 gap-8 border border-black/[0.08] border-t-0 bg-white p-6 sm:p-8 lg:grid-cols-12 lg:p-10">
            <div className="lg:col-span-7">
              <h3 className="font-display text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-on-surface sm:text-[30px]">
                {role.headline}
              </h3>
              <p className="mt-4 max-w-xl text-body-md leading-relaxed text-on-surface-variant">
                {role.intro}
              </p>
              <ul className="mt-6 space-y-2.5">
                {role.points.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-body-sm leading-snug text-on-surface">
                    <HandTick className="mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <Link
                to="/features"
                className="mt-8 inline-flex items-center gap-1.5 text-body-sm font-semibold text-primary underline-offset-4 transition-colors hover:underline"
              >
                <span>See the {role.label.toLowerCase()}’s screens</span>
                <span aria-hidden="true" className="material-symbols-outlined text-[17px]">
                  arrow_forward
                </span>
              </Link>
            </div>
            <div className="lg:col-span-5">
              <figure className="h-full -rotate-1 border border-black/[0.10] bg-[#fffdf6] p-6">
                <span aria-hidden="true" className="material-symbols-outlined text-[28px] text-primary/40">
                  format_quote
                </span>
                <blockquote className="mt-2 font-display text-[19px] font-semibold leading-snug text-on-surface">
                  {role.painLine}
                </blockquote>
                <figcaption className="mt-4 text-xs font-medium text-on-surface-variant">
                  Heard, in some form, at almost every first committee meeting.
                </figcaption>
                <HandNote text={role.note} className="mt-5 -rotate-2" />
              </figure>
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
                        <Stamp text="AGM ready" className="hidden sm:inline-block" />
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

      {/* Interactive demo: tap through four ordinary moments in the app */}
      <section className="border-b border-black/[0.08] bg-white py-16 md:py-24">
        <div className="mx-auto max-w-container px-4 sm:px-6 md:px-8">
          <div className="grid gap-6 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <p className="flex items-center gap-3 text-sm font-semibold text-primary">
                <span aria-hidden="true" className="h-px w-7 bg-primary" />
                Try it, right here
              </p>
              <h2 className="mt-4 font-display text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-on-surface md:text-[42px]">
                Four ordinary moments. <ScribbleUnderline>Tap through them</ScribbleUnderline>.
              </h2>
            </div>
            <p className="text-body-md leading-relaxed text-on-surface-variant md:col-span-5 md:justify-self-end">
              No tour, no video. Pick a moment and{" "}
              <span className="marker-highlight">press the button in the phone</span> — that’s
              genuinely most of what using ResidentOne feels like.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
            {/* Scene picker */}
            <div className="order-2 space-y-1 lg:order-1 lg:col-span-5">
              {DEMO_SCENES.map((scene) => {
                const isActive = demoScene === scene.id;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setDemoScene(scene.id)}
                    className={`w-full cursor-pointer border-l-2 px-4 py-4 text-left transition-colors ${
                      isActive
                        ? "border-primary bg-surface-container-low"
                        : "border-transparent hover:bg-surface-container-low/60"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-primary">
                        {scene.icon}
                      </span>
                      <span className={`font-display text-[17px] font-bold ${isActive ? "text-primary" : "text-on-surface"}`}>
                        {scene.label}
                      </span>
                    </span>
                    <span className="mt-1.5 block pl-[30px] text-body-sm leading-relaxed text-on-surface-variant">
                      {scene.desc}
                    </span>
                  </button>
                );
              })}
              <HandNote text="tap it — it works" className="ml-4 mt-4 -rotate-2" />
            </div>

            {/* Phone */}
            <div className="order-1 mx-auto w-full max-w-[360px] lg:order-2 lg:col-span-4">
              <div className="rounded-[26px] border border-black/[0.14] bg-white p-3 shadow-[0_18px_44px_rgba(0,35,22,0.12)]">
                <div className="overflow-hidden rounded-[18px] border border-black/[0.08]">
                  <div className="flex items-center justify-between border-b border-black/[0.06] bg-surface-container-low px-4 py-2.5">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-on-surface">
                      <span aria-hidden="true" className="material-symbols-outlined text-[15px] text-primary">
                        apartment
                      </span>
                      Shanti Enclave
                    </span>
                    <span className="flex items-center gap-1 text-[10px] font-medium text-on-surface-variant">
                      <span aria-hidden="true" className="material-symbols-outlined text-[13px]">
                        lock
                      </span>
                      Sample data
                    </span>
                  </div>

                  <div className="min-h-[300px] p-4">
                    {demoScene === "visitor" && (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-on-surface-variant">
                          Gate 1 · Visitor waiting
                        </p>
                        <div className="mt-3 border border-black/[0.08] p-3.5">
                          <p className="flex items-center gap-2 text-sm font-bold text-on-surface">
                            <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-primary">
                              person
                            </span>
                            Amit Sharma
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                            Guest for Flat B-402 · White City, DL-3C-8912
                            <br />
                            “Here to see Rakesh and family.”
                          </p>
                        </div>
                        {!visitorApproved ? (
                          <>
                            <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-amber-700">
                              <span aria-hidden="true" className="material-symbols-outlined text-[15px]">
                                schedule
                              </span>
                              Waiting for the resident to approve…
                            </p>
                            <button
                              type="button"
                              onClick={() => setVisitorApproved(true)}
                              className="mt-4 w-full cursor-pointer rounded bg-primary py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
                            >
                              Approve entry
                            </button>
                          </>
                        ) : (
                          <>
                            <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-primary">
                              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                                check_circle
                              </span>
                              Approved — the guard’s console just updated.
                            </p>
                            <div className="mt-3 border border-dashed border-primary/40 bg-surface-container-low p-3 text-center">
                              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant">
                                Gate pass PIN
                              </p>
                              <p className="mt-0.5 font-display text-2xl font-bold tracking-[0.2em] text-on-surface">4826</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setVisitorApproved(false)}
                              className="mt-3 cursor-pointer text-xs font-semibold text-primary underline underline-offset-2"
                            >
                              Run it again
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {demoScene === "billing" && (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-on-surface-variant">
                          Maintenance · December
                        </p>
                        <div className="mt-3 space-y-1.5 text-xs text-on-surface-variant">
                          <div className="flex justify-between border-b border-black/[0.06] py-1.5">
                            <span>Society maintenance</span>
                            <span className="font-semibold text-on-surface">₹1,800</span>
                          </div>
                          <div className="flex justify-between border-b border-black/[0.06] py-1.5">
                            <span>Lift AMC &amp; DG surcharge</span>
                            <span className="font-semibold text-on-surface">₹350</span>
                          </div>
                          <div className="flex justify-between border-b border-black/[0.06] py-1.5">
                            <span>Sinking fund</span>
                            <span className="font-semibold text-on-surface">₹150</span>
                          </div>
                          <div className="flex justify-between pt-1.5 text-sm font-bold text-on-surface">
                            <span>Total due</span>
                            <span>₹2,300</span>
                          </div>
                        </div>
                        {!billPaid ? (
                          <button
                            type="button"
                            onClick={() => setBillPaid(true)}
                            className="mt-4 w-full cursor-pointer rounded bg-primary py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
                          >
                            Pay ₹2,300 via UPI
                          </button>
                        ) : (
                          <>
                            <p className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-primary">
                              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                                check_circle
                              </span>
                              Payment received — receipt issued instantly.
                            </p>
                            <div className="relative mt-3 border border-primary/20 bg-surface-container-low p-3 text-xs leading-relaxed text-on-surface-variant">
                              <Stamp text="Paid ✓" className="absolute -top-3 right-3 bg-[#fffdf6]" />
                              Receipt #R-2026-0841 · Settled to the society
                              account · UPI txn confirmed, no screenshot needed.
                            </div>
                            <button
                              type="button"
                              onClick={() => setBillPaid(false)}
                              className="mt-3 cursor-pointer text-xs font-semibold text-primary underline underline-offset-2"
                            >
                              Run it again
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {demoScene === "complaint" && (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-on-surface-variant">
                          Complaint · Flat B-402
                        </p>
                        <p className="mt-3 text-sm font-bold text-on-surface">Leaky kitchen tap</p>
                        <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                          Raised with a photo at 9:04 AM. No phone call to the office needed.
                        </p>
                        <ol className="mt-4 space-y-2.5 text-xs">
                          <li className="flex items-center gap-2 font-medium text-on-surface">
                            <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">
                              {complaintStep >= 0 ? "check_circle" : "radio_button_unchecked"}
                            </span>
                            Raised by resident
                            {complaintStep === 0 && <span className="text-on-surface-variant">— waiting</span>}
                          </li>
                          <li
                            className={`flex items-center gap-2 ${
                              complaintStep >= 1 ? "font-medium text-on-surface" : "text-on-surface-variant"
                            }`}
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">
                              {complaintStep >= 1 ? "check_circle" : "radio_button_unchecked"}
                            </span>
                            Ramesh (plumber) assigned · ETA today, 4 PM
                          </li>
                          <li
                            className={`flex items-center gap-2 ${
                              complaintStep >= 2 ? "font-medium text-on-surface" : "text-on-surface-variant"
                            }`}
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">
                              {complaintStep >= 2 ? "check_circle" : "radio_button_unchecked"}
                            </span>
                            Fixed, photo uploaded · resident confirmed
                          </li>
                        </ol>
                        {complaintStep === 0 && (
                          <button
                            type="button"
                            onClick={() => setComplaintStep(1)}
                            className="mt-5 w-full cursor-pointer rounded bg-primary py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
                          >
                            Assign to Ramesh
                          </button>
                        )}
                        {complaintStep === 1 && (
                          <button
                            type="button"
                            onClick={() => setComplaintStep(2)}
                            className="mt-5 w-full cursor-pointer rounded bg-primary py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
                          >
                            Mark job done
                          </button>
                        )}
                        {complaintStep === 2 && (
                          <button
                            type="button"
                            onClick={() => setComplaintStep(0)}
                            className="mt-5 cursor-pointer text-xs font-semibold text-primary underline underline-offset-2"
                          >
                            Run it again
                          </button>
                        )}
                      </div>
                    )}

                    {demoScene === "notice" && (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-on-surface-variant">
                          New notice · Draft
                        </p>
                        <div className="mt-3 border border-black/[0.08] p-3.5">
                          <p className="text-sm font-bold text-on-surface">Water supply off Sunday, 9–11 AM</p>
                          <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                            Tank cleaning in Towers A &amp; B. Please store water in advance.
                          </p>
                        </div>
                        {!noticePublished ? (
                          <button
                            type="button"
                            onClick={() => setNoticePublished(true)}
                            className="mt-4 w-full cursor-pointer rounded bg-primary py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
                          >
                            Publish to all flats
                          </button>
                        ) : (
                          <>
                            <p className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-primary">
                              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                                check_circle
                              </span>
                              Published to 180 flats.
                            </p>
                            <div className="mt-3 space-y-1.5 text-xs text-on-surface-variant">
                              <Stamp text="142 read ✓" className="mb-1" />
                              <div className="flex justify-between border-b border-black/[0.06] py-1.5">
                                <span>Read so far</span>
                                <span className="font-semibold text-on-surface">142 / 180 flats</span>
                              </div>
                              <div className="flex justify-between py-1.5">
                                <span>Reminder to unread flats</span>
                                <span className="font-semibold text-on-surface">Sent automatically</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setNoticePublished(false)}
                              className="mt-3 cursor-pointer text-xs font-semibold text-primary underline underline-offset-2"
                            >
                              Run it again
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <p className="mt-3 text-center text-[11px] text-on-surface-variant">
                A miniature, with sample data — the real app does the same thing for real.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* A day at the society: hour-by-hour timeline */}
      <section className="border-b border-black/[0.08] bg-surface py-16 md:py-24">
        <div className="mx-auto max-w-container px-4 sm:px-6 md:px-8">
          <div className="grid gap-6 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <p className="flex items-center gap-3 text-sm font-semibold text-primary">
                <span aria-hidden="true" className="h-px w-7 bg-primary" />
                A day at the society
              </p>
              <h2 className="mt-4 font-display text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-on-surface md:text-[42px]">
                This is most societies, <ScribbleUnderline>roughly</ScribbleUnderline>.
              </h2>
            </div>
            <div className="md:col-span-5 md:justify-self-end">
              <p className="text-body-md leading-relaxed text-on-surface-variant">
                Nothing dramatic happens in a housing society. That’s rather the point — the
                minutes are the ones that add up.
              </p>
              <HandNote text="sound familiar?" className="mt-3 rotate-1" />
            </div>
          </div>

          <ol className="relative mt-12 border-t border-black/[0.12]">
            {DAY_TIMELINE.map((entry) => (
              <li
                key={entry.time}
                className="grid grid-cols-[52px_1fr] items-start gap-4 border-b border-black/[0.08] py-6 sm:grid-cols-[72px_1fr_1.4fr] sm:gap-8"
              >
                <span className="font-display text-[15px] font-bold text-primary">{entry.time}</span>
                <div>
                  <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant">
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">
                      {entry.icon}
                    </span>
                    {entry.who}
                  </span>
                  <h3 className="mt-1.5 font-display text-[17px] font-bold leading-snug text-on-surface">
                    {entry.title}
                  </h3>
                </div>
                <p className="col-span-2 pl-[68px] text-body-sm leading-relaxed text-on-surface-variant sm:col-span-1 sm:pl-0">
                  {entry.desc}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Committee voices: the frustrations, in their own words */}
      <section className="border-b border-black/[0.08] bg-white py-16 md:py-24">
        <div className="mx-auto max-w-container px-4 sm:px-6 md:px-8">
          <div className="grid gap-6 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <p className="flex items-center gap-3 text-sm font-semibold text-primary">
                <span aria-hidden="true" className="h-px w-7 bg-primary" />
                Sound familiar?
              </p>
              <h2 className="mt-4 font-display text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-on-surface md:text-[42px]">
                Every committee tells us some version of these.
              </h2>
            </div>
            <p className="text-body-md leading-relaxed text-on-surface-variant md:col-span-5 md:justify-self-end">
              Different societies,{" "}
              <span className="marker-highlight">same three sentences</span> — usually in the first
              five minutes of the first call.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {VOICES.map((voice) => (
              <figure
                key={voice.role}
                className={`relative border border-black/[0.10] bg-[#fffdf6] p-6 pt-8 ${voice.rotate}`}
              >
                <span
                  aria-hidden="true"
                  className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 rotate-[-2deg] bg-[#e9dcb8]/80"
                />
                <span aria-hidden="true" className="material-symbols-outlined text-[26px] text-primary/40">
                  format_quote
                </span>
                <blockquote className="mt-2 font-display text-[18px] font-semibold leading-snug text-on-surface">
                  {voice.quote}
                </blockquote>
                <figcaption className="mt-5 border-t border-black/[0.08] pt-3">
                  <span className="block text-sm font-bold text-on-surface">{voice.role}</span>
                  <span className="mt-0.5 block text-xs text-on-surface-variant">{voice.society}</span>
                </figcaption>
              </figure>
            ))}
          </div>

          <HandNote text="if one of these is yours — we built this page for you" className="mt-8 -rotate-1" />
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
              Ready to move your society off the <HandCircle>WhatsApp group</HandCircle>?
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
