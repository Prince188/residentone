/**
 * @file FeaturesPage.js
 * @description Product overview page showing ResidentOne's four core modules:
 * maintenance billing, gate security, community governance, and amenity bookings.
 *
 * Layout follows the same editorial system as the landing page: tinted hero with
 * a hand-drawn illustration, hairline module strip below, and flat feature cards
 * each topped with its own illustration.
 *
 * SEO & Schema:
 * - Renders `<SEO>` with canonical path `/features` and an `ItemList` JSON-LD schema.
 */
import { Link } from "react-router-dom";
import SEO from "../../components/SEO";
import {
  AmenitiesIllustration,
  BillingIllustration,
  GateIllustration,
  NoticesIllustration,
} from "./Illustrations";
import {
  HandCircle,
  HandTick,
  ScribbleUnderline,
  Stamp,
  StickyNote,
} from "../../components/PencilNotes";

// Four feature pillars rendered in the deep-dive grid.
const featureDetails = [
  {
    tag: "Maintenance & ledgers",
    icon: "build",
    title: "Maintenance billing and zero-fee UPI",
    desc: "Stop chasing payments and filing receipts. Generate recurring invoices, send payment links on WhatsApp or SMS, and give every resident a ledger they can check themselves.",
    items: [
      "Automated monthly and quarterly maintenance invoices",
      "Zero-convenience-fee UPI and QR code payments via Cashfree",
      "Real-time expense tracking with digital audit trails",
    ],
    note: "the treasurer opens this every Monday",
  },
  {
    tag: "Gate & guard",
    icon: "shield_person",
    title: "Visitor passes and intercom at the gate",
    desc: "Replace the paper register with a tablet the guard can actually use. Residents pre-approve guests and deliveries with one tap, and get a call at the flat when someone arrives.",
    items: [
      "Digital visitor pre-approvals with QR and PIN passes",
      "Audible guard-to-resident intercom on phones, no wiring",
      "Leave-at-gate delivery logs and a full vehicle registry",
    ],
    note: "big buttons on purpose",
  },
  {
    tag: "Community governance",
    icon: "forum",
    title: "Notices, discussions and secret ballots",
    desc: "Give the committee one official place to publish. Notices carry read receipts, and elections or polls run as secure ballots instead of noisy group chats.",
    items: [
      "Official committee notices with read-receipt tracking",
      "Secret and open ballot community polls",
      "Resident directory with privacy number masking",
    ],
    note: "read receipts end most arguments",
  },
  {
    tag: "Amenities",
    icon: "event_available",
    title: "Clubhouse and facility bookings",
    desc: "Let residents book the party hall, pool or tennis court themselves. Slots are blocked the moment they are taken, with the fee and deposit collected at booking.",
    items: [
      "Live calendar with automatic conflict prevention",
      "Amenity fee and refundable deposit collection",
      "Configurable usage rules and peak-hour quotas",
    ],
    note: "no more double-booked hall",
  },
];

// Illustration paired with each module card, keyed by the module tag.
const FEATURE_ART = {
  "Maintenance & ledgers": BillingIllustration,
  "Gate & guard": GateIllustration,
  "Community governance": NoticesIllustration,
  Amenities: AmenitiesIllustration,
};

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
    { "@type": "ListItem", "position": 4, "name": "Facility & Amenity Booking System" },
  ],
};

export default function FeaturesPage() {
  return (
    <div className="bg-white">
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

      {/* Hero: editorial copy beside the hand-drawn gate scene, module strip below */}
      <header
        className="border-b border-black/[0.08]"
        style={{
          background:
            "radial-gradient(ellipse at 84% 24%, #e1eee4 0%, transparent 48%), #f4f6f5",
        }}
      >
        <div className="mx-auto grid max-w-container grid-cols-1 items-center gap-10 px-4 pb-12 pt-12 sm:px-6 md:px-8 md:pb-14 md:pt-16 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6">
            <p className="flex items-center gap-3 text-sm font-semibold text-primary">
              <span aria-hidden="true" className="h-px w-7 bg-primary" />
              Platform architecture
            </p>
            <h1 className="mt-5 font-display text-[38px] font-bold leading-[1.06] tracking-[-0.03em] text-on-surface sm:text-[48px] lg:text-[54px]">
              Every module your society <ScribbleUnderline>runs on</ScribbleUnderline>.
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-[1.65] text-on-surface-variant">
              From the entrance gate to the treasurer's balance sheet, ResidentOne covers the
              daily work of a housing society <span className="marker-highlight">without the spreadsheets</span>.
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
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface no-underline underline-offset-4 transition-colors hover:text-primary hover:underline"
              >
                <span>Compare plans</span>
                <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">
                  arrow_outward
                </span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <GateIllustration className="mx-auto h-auto w-full max-w-[540px]" />
          </div>
        </div>

        {/* Module strip: four numbered hairline cells */}
        <div className="mx-auto max-w-container px-4 sm:px-6 md:px-8">
          <div className="grid grid-cols-2 border-t border-black/[0.10] md:grid-cols-4">
            {featureDetails.map((f, i) => (
              <div
                key={f.tag}
                className="flex items-center justify-between gap-3 border-b border-black/[0.10] py-4 pr-4 md:border-b-0 md:border-r md:px-5 md:first:pl-0 md:last:border-r-0"
              >
                <span className="flex items-center gap-2.5 text-[13px] font-semibold text-on-surface">
                  <span className="font-display text-[11px] font-bold text-primary">{`0${i + 1}`}</span>
                  {f.tag}
                </span>
                <span aria-hidden="true" className="material-symbols-outlined text-[19px] text-primary">
                  {f.icon}
                </span>
              </div>
            ))}
          </div>
        </div>
      </header>

      {/* Feature deep-dives: flat two-column cards, each paired with an illustration */}
      <section className="border-b border-black/[0.08] bg-white py-16 md:py-24">
        <div className="mx-auto max-w-container px-4 sm:px-6 md:px-8">
          <div className="grid gap-6 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <p className="flex items-center gap-3 text-sm font-semibold text-primary">
                <span aria-hidden="true" className="h-px w-7 bg-primary" />
                What's inside
              </p>
              <h2 className="mt-4 font-display text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-on-surface md:text-[42px]">
                Four modules. <span className="text-primary"><HandCircle strokeClassName="text-primary">One society</HandCircle></span>.
              </h2>
            </div>
            <p className="text-body-md leading-relaxed text-on-surface-variant md:col-span-5 md:justify-self-end">
              Each module works on its own, and they share the same flats, residents and
              committee roles — so nothing is entered twice.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {featureDetails.map((f, i) => {
              const Art = FEATURE_ART[f.tag];
              return (
                <section
                  key={f.title}
                  className="overflow-hidden rounded-md border border-black/[0.10] bg-white transition-colors duration-150 hover:border-primary/35"
                >
                  {/* Illustration band */}
                  <div className="border-b border-black/[0.06] bg-surface/70 px-4 pb-2 pt-4 sm:px-6">
                    <Art className="mx-auto h-auto w-full max-w-[420px]" />
                  </div>

                  <div className="p-6 sm:p-8">
                    <div className="flex items-center justify-between border-b border-black/[0.08] pb-5">
                      <span className="flex items-center gap-2.5 text-xs font-semibold text-primary">
                        <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                          {f.icon}
                        </span>
                        {f.tag}
                      </span>
                      <span className="font-display text-sm font-bold text-on-surface-muted">
                        {`0${i + 1}`}
                      </span>
                    </div>

                    <h3 className="mt-6 font-display text-[23px] font-bold leading-snug tracking-[-0.01em] text-on-surface md:text-[26px]">
                      {f.title}
                    </h3>
                    <p className="mt-3 text-body-sm leading-relaxed text-on-surface-variant">{f.desc}</p>
                    <ul className="mt-6 space-y-2.5">
                      {f.items.map((item) => (
                        <li key={item} className="flex items-start gap-2.5 text-body-sm leading-snug text-on-surface">
                          <HandTick className="mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-7 flex flex-wrap items-start justify-between gap-4">
                      <StickyNote text={f.note} />
                      <Stamp text="Included ✓" className="mt-2" />
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom CTA: flat deep-emerald band */}
      <section className="bg-primary-dark text-white">
        <div className="mx-auto grid max-w-container gap-10 px-4 py-16 sm:px-6 md:grid-cols-12 md:items-end md:px-8 md:py-20">
          <div className="md:col-span-7">
            <p className="flex items-center gap-3 text-sm font-semibold text-emerald-300">
              <span aria-hidden="true" className="h-px w-7 bg-emerald-300" />
              Ready when you are
            </p>
            <h2 className="mt-5 max-w-2xl font-display text-[32px] font-bold leading-[1.06] tracking-[-0.03em] text-white md:text-[44px]">
              Ready to move your society onto <HandCircle>one platform</HandCircle>?
            </h2>
          </div>
          <div className="md:col-span-5">
            <p className="max-w-md text-[15px] leading-relaxed text-white/70">
              Start with your flats and residents. Every module is included from day one, with
              no setup fee.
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
