/**
 * @file FeaturesPage.js
 * @description Detailed product overview page showcasing ResidentOne's four
 * core functional pillars: maintenance billing, gate security, community
 * governance, and amenity reservations.
 *
 * SEO & Schema:
 * - Renders `<SEO>` with canonical path `/features`, feature-focused keywords,
 *   and an `ItemList` JSON-LD schema (`featuresSchema`) indexing each module.
 *
 * State & User Flows:
 * - Stateless marketing page: contained glass hero with a module tile preview,
 *   a 2x2 bento grid of feature deep-dives, and a deep-emerald conversion panel.
 * - Directs visitors to create an account (`/register`) or review subscription
 *   tiers (`/pricing`).
 */
import { Link } from "react-router-dom";
import SEO from "../../components/SEO";

// Feature pillar definitions rendered as cards in the bento grid.
// `tint` pairs background and icon colors for each module's visual badge.
const featureDetails = [
  {
    tag: "Maintenance & Ledgers",
    icon: "build",
    tint: "bg-[#E0F2FE] text-[#0369A1]",
    title: "Automated Maintenance & Zero-Fee UPI",
    desc: "Eliminate manual bookkeeping and messy receipts. Automate recurring monthly billing, send instant WhatsApp/SMS reminders, and give residents a transparent ledger with instant PDF receipts.",
    items: [
      "Automated monthly & quarterly maintenance invoice generation",
      "Instant zero-convenience-fee UPI & QR code payments",
      "Real-time society expense tracking and digital audit trails",
    ],
  },
  {
    tag: "Gate & Guard OS",
    icon: "shield_person",
    tint: "bg-[#E8FDF2] text-[#006948]",
    title: "Smart Gate Pass & Intercom Security",
    desc: "Transform entry gates with modern digital passes. Residents pre-approve guests and deliveries with one tap, while security guards verify vehicles and staff without touching paper registers.",
    items: [
      "Digital visitor pre-approvals with QR entry passes",
      "Real-time audible guard intercom ringing directly on phones",
      "Leave at gate delivery logs and full vehicle registries",
    ],
  },
  {
    tag: "Community Governance",
    icon: "forum",
    tint: "bg-[#EDE9FE] text-[#6D28D9]",
    title: "Moderated Notices & Secret Digital Ballots",
    desc: "Create an official, spam-free space for committee announcements, emergency alerts, and democratic community polling. Eliminate WhatsApp arguments with structured discussions.",
    items: [
      "Official committee notices with read-receipt tracking",
      "Secure secret and open ballot community elections",
      "Full resident directory with privacy number masking",
    ],
  },
  {
    tag: "Amenities & Lifestyle",
    icon: "event_available",
    tint: "bg-[#FEF3C7] text-[#B45309]",
    title: "Clubhouse & Facility Reservation",
    desc: "Offer transparent self-service scheduling for clubhouses, swimming pools, tennis courts, and party halls. Automated time slot allocation prevents duplicate bookings.",
    items: [
      "Real-time calendar view with automatic conflict prevention",
      "Integrated amenity fee collection and deposit handling",
      "Configurable usage guidelines and peak hour quotas",
    ],
  },
];

// JSON-LD ItemList schema surfacing the core feature modules in search results.
const featuresSchema = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "ResidentOne Features & Modules",
  description: "Comprehensive suite of residential management tools",
  itemListElement: [
    { "@type": "ListItem", "position": 1, "name": "Automated Maintenance Tracking" },
    { "@type": "ListItem", "position": 2, "name": "Smart Security & Visitor Management" },
    { "@type": "ListItem", "position": 3, "name": "Community Communication Hub" },
    { "@type": "ListItem", "position": 4, "name": "Facility & Amenity Booking System" }
  ]
};

export default function FeaturesPage() {
  return (
    <main className="flex-grow bg-surface">
      <SEO
        title="Features & Modules — Gate Security, Billing & Resident Tools"
        description="Explore ResidentOne features: automated maintenance tracking, digital visitor security, complaint resolution, facility bookings, and official notices."
        keywords={[
          "society management features",
          "apartment security system",
          "maintenance billing automation",
          "society amenity booking",
          "digital resident directory",
          "visitor pass app",
        ]}
        canonicalPath="/features"
        schema={featuresSchema}
      />

      {/* Hero: contained frosted panel, left-aligned copy beside a 2x2 module tile preview */}
      <section className="relative overflow-hidden pt-28 pb-14 md:pt-36 md:pb-20">
        <div aria-hidden="true" className="pointer-events-none absolute -top-16 right-[12%] h-80 w-80 rounded-full bg-primary/[0.07] blur-[90px]" />
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-emerald-300/[0.12] blur-[100px]" />

        <div className="relative mx-auto max-w-container px-4 sm:px-margin-mobile md:px-margin-desktop">
          <div className="grid items-center gap-10 rounded-[28px] border border-black/[0.06] bg-white/70 px-5 py-10 shadow-[0_24px_60px_rgba(0,35,22,0.08)] backdrop-blur-xl sm:px-8 md:px-12 md:py-14 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="text-xs font-bold text-primary uppercase tracking-widest bg-primary-light px-3.5 py-1 rounded-full border border-primary/15 inline-block mb-4">
                Platform Architecture
              </span>
              <h1 className="text-[34px] md:text-[46px] lg:text-[52px] leading-[1.08] tracking-tight font-bold text-on-surface mb-5 font-display">
                Powerful Modules for <span className="text-gradient-emerald">Modern Societies</span>
              </h1>
              <p className="text-body-md md:text-body-lg text-on-surface-variant max-w-xl mb-8 leading-relaxed">
                From the entrance gate to the treasurer's balance sheet, ResidentOne is built to streamline every aspect of residential living with effortless precision.
              </p>
              <div className="flex flex-wrap gap-3.5">
                <Link
                  to="/register"
                  className="ios-btn-primary group px-8 py-3.5 text-body-sm no-underline shadow-[0_4px_16px_rgba(0,105,72,0.25)]"
                >
                  <span>Get Started Free</span>
                  <span className="material-symbols-outlined text-[18px] transition-transform duration-200 group-hover:translate-x-1">
                    arrow_forward
                  </span>
                </Link>
                <Link
                  to="/pricing"
                  className="ios-btn-secondary px-7 py-3.5 text-body-sm no-underline"
                >
                  Compare Plans
                </Link>
              </div>
            </div>

            {/* Module tile preview: the four pillars at a glance */}
            <div className="grid grid-cols-2 gap-3 lg:col-span-5">
              {featureDetails.map((f, i) => (
                <div
                  key={f.tag}
                  style={{ animationDelay: `${i * 0.7}s` }}
                  className="animate-float-slow rounded-2xl border border-black/[0.06] bg-white p-4 shadow-[0_12px_30px_rgba(0,35,22,0.06)]"
                >
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${f.tint}`}>
                    <span className="material-symbols-outlined text-[20px]">{f.icon}</span>
                  </div>
                  <p className="mt-3 text-xs font-bold leading-snug text-on-surface">{f.tag}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Feature deep-dives: 2x2 bento grid with a visual panel atop each card */}
      <div className="mx-auto max-w-container px-4 sm:px-margin-mobile md:px-margin-desktop pb-20">
        <div className="grid gap-6 md:grid-cols-2">
          {featureDetails.map((f, i) => (
            <section
              key={f.title}
              className="group rounded-[28px] border border-black/[0.06] bg-white p-5 shadow-[0_16px_40px_rgba(0,35,22,0.06)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_rgba(0,35,22,0.10)] sm:p-7"
            >
              {/* Visual panel: module icon tile over a ghost watermark icon, with ghost index */}
              <div className="relative flex h-44 items-center justify-center overflow-hidden rounded-2xl border border-black/[0.04] bg-surface-container-low">
                <span className="absolute right-4 top-3 font-display text-4xl font-bold leading-none text-black/[0.07]">
                  {`0${i + 1}`}
                </span>
                <span aria-hidden="true" className="material-symbols-outlined absolute -bottom-8 -right-5 rotate-12 text-[150px] text-primary opacity-[0.07]">
                  {f.icon}
                </span>
                <div className={`flex h-16 w-16 items-center justify-center rounded-[22px] shadow-xs transition-transform duration-300 group-hover:scale-110 ${f.tint}`}>
                  <span className="material-symbols-outlined text-[32px]">{f.icon}</span>
                </div>
              </div>

              <div className="mt-6">
                <span className="inline-flex items-center gap-2 bg-primary-light text-primary px-3.5 py-1 rounded-full text-xs font-bold">
                  {f.tag}
                </span>
                <h2 className="mt-3 text-[22px] md:text-[26px] font-bold leading-snug text-on-surface font-display">{f.title}</h2>
                <p className="mt-2.5 text-body-sm leading-relaxed text-on-surface-variant">{f.desc}</p>
                <ul className="mt-5 space-y-2.5">
                  {f.items.map((item) => (
                    <li key={item} className="flex items-center gap-2.5 text-body-sm text-on-surface">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-light text-primary">
                        <span className="material-symbols-outlined text-[14px]">check</span>
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ))}
        </div>
      </div>

      {/* Bottom Conversion CTA: deep-emerald floating panel, matching the footer panel language */}
      <section className="px-3 pb-20 sm:px-6 md:pb-24">
        <div className="relative mx-auto max-w-container overflow-hidden rounded-[28px] bg-gradient-to-br from-primary-deep via-[#043C29] to-primary-deep px-6 py-14 text-center text-white shadow-[0_24px_60px_rgba(0,35,22,0.18)] md:py-16">
          <div aria-hidden="true" className="pointer-events-none absolute -top-24 right-[10%] h-64 w-64 rounded-full bg-emerald-400/15 blur-3xl" />
          <div className="relative mx-auto max-w-2xl">
            <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-emerald-300">
              <span className="material-symbols-outlined text-[28px]">apartment</span>
            </div>
            <h2 className="text-[28px] md:text-[36px] font-bold font-display text-white mb-3">
              Ready to Transform Your Community?
            </h2>
            <p className="text-body-md leading-relaxed text-white/70 max-w-xl mx-auto mb-8">
              Bring billing, gate security, and community communication into one calm dashboard — ResidentOne makes it simple.
            </p>
            <Link
              to="/register"
              className="group inline-flex items-center gap-2 rounded-full bg-white px-8 py-3.5 text-body-sm font-semibold text-primary-deep no-underline shadow-[0_12px_30px_rgba(0,0,0,0.25)] transition-all duration-150 hover:bg-emerald-50 active:scale-[0.97]"
            >
              <span>Get Started Today</span>
              <span className="material-symbols-outlined text-[18px] transition-transform duration-200 group-hover:translate-x-1">
                arrow_forward
              </span>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
