/**
 * @file PricingPage.js
 * @description Interactive custom-quote configurator for residential societies.
 * Lets visitors choose their unit count, optionally enter their society name,
 * and pick a subscription duration from `BILLING_DURATIONS` before launching a
 * pre-filled WhatsApp quote request.
 *
 * SEO & Schema:
 * - Renders `<SEO>` with canonical path `/pricing` and a `Product` JSON-LD
 *   schema (`pricingSchema`) enumerating the four subscription duration offers.
 *
 * State & User Flows:
 * - `billing`: active duration key (`"semi_annual" | "yearly" | "24months" | "36months"`).
 * - `units`: configured residential unit count (default `150`; stepper 1–2000,
 *   range slider 1–1000).
 * - `societyName`: optional label interpolated into the WhatsApp message body.
 * - Also exports `INCLUDED_FEATURES` so other views can reuse the feature list.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import SEO from "../../components/SEO";
import { BILLING_DURATIONS } from "../../lib/societies";

// Shared checklist of core modules unlocked across every subscription duration.
export const INCLUDED_FEATURES = [
  "Full Society Management & Admin Portal",
  "Gatekeeper & Instant Visitor Passes",
  "Automated Maintenance Invoicing & Ledger",
  "Cashfree UPI, Card & Netbanking Collection",
  "Complaints & Helpdesk Ticketing",
  "Amenity Booking & Notice Broadcasts",
  "Resident Directory & Multi-Wing Admin Matrix",
  "Emergency SOS & Guard Patrol Logging",
];

// Sales WhatsApp number in E.164 digits without the leading "+" for `wa.me` links.
const WHATSAPP_NUMBER = "919106269655";

// JSON-LD Product schema advertising ResidentOne's four billing duration offers.
const pricingSchema = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "ResidentOne Society Management Plans",
  description:
    "Tailored per-unit society management plans with all platform features included, zero setup fees, and dedicated onboarding support.",
  offers: [
    {
      "@type": "Offer",
      name: "6 Months Plan",
      availability: "https://schema.org/InStock",
      description: "Semi-annual society management access tailored to your society size.",
    },
    {
      "@type": "Offer",
      name: "12 Months (Annual) Plan",
      availability: "https://schema.org/InStock",
      description: "Annual uninterrupted society management access.",
    },
    {
      "@type": "Offer",
      name: "24 Months (2 Years) Plan",
      availability: "https://schema.org/InStock",
      description: "2-year uninterrupted society management access.",
    },
    {
      "@type": "Offer",
      name: "36 Months (+4 Months Extra Offer) Plan",
      availability: "https://schema.org/InStock",
      description: "3-year society management access with 4 extra months free (40 months total validity).",
    },
  ],
};

export default function PricingPage() {
  const [billing, setBilling] = useState("yearly"); // "semi_annual" | "yearly" | "24months" | "36months"
  const [units, setUnits] = useState(150);
  const [societyName, setSocietyName] = useState("");

  // Build a URL-encoded `wa.me` deep link containing the user's selected unit
  // count, subscription duration label, and optional society name so sales
  // receives full quote context on the first message.
  const buildWhatsAppUrl = (planLabel) => {
    const cleanSociety = societyName.trim();
    const message = cleanSociety
      ? `Hi ResidentOne team, I would like to get an instant quote for ${cleanSociety} (~${units} units, ${planLabel}).`
      : `Hi ResidentOne team, I would like to get an instant quote for our residential society (~${units} units, ${planLabel}).`;
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  };

  // Display copy and highlight bullets keyed by billing duration ID.
  // Kept separate from `BILLING_DURATIONS` so marketing messaging can evolve
  // independently of duration metadata shared with the backend/admin flows.
  const planDetailsMap = {
    semi_annual: {
      id: "semi_annual",
      name: "6 Months Access",
      desc: "Flexible semi-annual plan tailored to your total residential units.",
      headline: "Custom Quote",
      period: "6-month billing",
      highlights: [
        "All 8 core society modules included",
        "No minimum flat requirement",
        "Zero setup or hidden onboarding fees",
      ],
      waLabel: "6 Months Plan",
    },
    yearly: {
      id: "yearly",
      name: "12 Months (Annual)",
      desc: "Uninterrupted annual coverage with priority onboarding and support.",
      headline: "Best Value Quote",
      period: "annual billing",
      highlights: [
        "All 8 core society modules included",
        "Priority data migration & committee onboarding",
        "Dedicated WhatsApp & phone support",
      ],
      waLabel: "12 Months (Annual) Plan",
    },
    "24months": {
      id: "24months",
      name: "24 Months (2 Years)",
      desc: "Long-term 2-year coverage for societies seeking multi-year stability.",
      headline: "2-Year Plan Quote",
      period: "24-month billing",
      highlights: [
        "24 months uninterrupted society coverage",
        "Priority data migration & committee onboarding",
        "Dedicated WhatsApp & phone support",
      ],
      waLabel: "24 Months (2 Years) Plan",
    },
    "36months": {
      id: "36months",
      name: "36 Months (3 Years) + 4 Months Extra",
      desc: "Maximum savings 3-year plan with 4 bonus months extra (40 months total validity).",
      headline: "36 + 4 Months Offer",
      period: "40 months total validity",
      highlights: [
        "4 Months Extra Free (40 months total validity)",
        "Priority data migration & committee onboarding",
        "Dedicated WhatsApp & phone support",
      ],
      waLabel: "36 Months Plan (+4 Months Extra Offer)",
    },
  };

  // Resolve the active plan copy and shared duration metadata (badges, bonus
  // months, total validity), falling back to annual defaults if unmatched.
  const selectedPlan = planDetailsMap[billing] || planDetailsMap.yearly;
  const selectedDuration =
    BILLING_DURATIONS.find((d) => d.id === billing) || BILLING_DURATIONS[1];

  return (
    <main className="flex-grow bg-surface">
      <SEO
        title="Society Management Plans & Custom Quote"
        description="Tailored per-unit plans for residential societies and apartments with all platform features included and zero hidden setup fees. Get an instant quote on WhatsApp."
        keywords={[
          "society software pricing",
          "apartment app plans",
          "housing society quote",
          "society maintenance billing software",
        ]}
        canonicalPath="/pricing"
        schema={pricingSchema}
      />

      {/* Hero */}
      <section className="pt-28 pb-12 md:pt-36 md:pb-16 px-4 sm:px-margin-mobile md:px-margin-desktop max-w-container mx-auto text-center">
        <span className="text-xs font-bold text-primary uppercase tracking-widest bg-primary-light px-3.5 py-1 rounded-full border border-primary/15 inline-block mb-3">
          Tailored Society Plans
        </span>
        <h1 className="text-[32px] md:text-[44px] lg:text-[52px] leading-tight font-bold text-on-surface mb-4 max-w-3xl mx-auto font-display">
          Custom Pricing Built Around Your Society
        </h1>
        <p className="text-body-md md:text-body-lg text-on-surface-variant max-w-2xl mx-auto mb-6 leading-relaxed">
          Pay only for the units you manage with <strong>no minimum houses required</strong>. Every
          plan unlocks <strong>all platform features</strong> with zero setup fees or hidden charges.
        </p>

        {/* Trust Anchors */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 mb-10 text-xs font-semibold text-on-surface-variant">
          <span className="inline-flex items-center gap-1.5 bg-white px-3.5 py-1.5 rounded-full border border-black/[0.06] shadow-xs">
            <span className="material-symbols-outlined text-[15px] text-primary">verified</span>
            Zero Setup Fees
          </span>
          <span className="inline-flex items-center gap-1.5 bg-white px-3.5 py-1.5 rounded-full border border-black/[0.06] shadow-xs">
            <span className="material-symbols-outlined text-[15px] text-primary">apps</span>
            All Features Included
          </span>
          <span className="inline-flex items-center gap-1.5 bg-white px-3.5 py-1.5 rounded-full border border-black/[0.06] shadow-xs">
            <span className="material-symbols-outlined text-[15px] text-primary">support_agent</span>
            Dedicated Onboarding Support
          </span>
        </div>

        {/* Unit Selector Configurator: stepper (1–2000), slider (1–1000), and optional society name */}
        <div className="mb-10 max-w-md mx-auto ios-card p-6">
          <div className="text-xs font-bold uppercase tracking-wider text-on-surface-muted mb-2">
            Number of Residential Units
          </div>

          <div className="flex items-center justify-center gap-4 mb-3">
            <button
              type="button"
              aria-label="Decrease units"
              className="w-10 h-10 rounded-full border border-black/[0.1] bg-surface-container text-xl font-semibold cursor-pointer flex items-center justify-center text-on-surface hover:bg-surface-container-high transition-colors active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
              onClick={() => setUnits((u) => Math.max(1, u > 10 ? u - 10 : u - 1))}
              disabled={units <= 1}
            >
              −
            </button>
            <div className="text-[34px] font-bold text-primary min-w-[90px] text-center font-display">
              {units}
            </div>
            <button
              type="button"
              aria-label="Increase units"
              className="w-10 h-10 rounded-full border border-black/[0.1] bg-surface-container text-xl font-semibold cursor-pointer flex items-center justify-center text-on-surface hover:bg-surface-container-high transition-colors active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
              onClick={() => setUnits((u) => Math.min(2000, u < 10 ? u + 1 : u + 10))}
              disabled={units >= 2000}
            >
              +
            </button>
          </div>

          <div className="px-2">
            <input
              type="range"
              min="1"
              max="1000"
              step="1"
              value={Math.min(units, 1000)}
              onChange={(e) => setUnits(Number(e.target.value))}
              className="w-full h-2 bg-surface-container rounded-lg appearance-none cursor-pointer accent-primary"
            />
            <div className="flex justify-between text-xs text-on-surface-muted mt-2">
              <span>No min (1+ units)</span>
              <span>Tailored per-unit plan</span>
              <span>1,000+ units</span>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-black/[0.06] text-left">
            <label
              htmlFor="quoteSocietyName"
              className="block text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted mb-1.5"
            >
              Society Name (Optional)
            </label>
            <input
              id="quoteSocietyName"
              type="text"
              value={societyName}
              onChange={(e) => setSocietyName(e.target.value)}
              placeholder="e.g. Green Valley Residency"
              className="ios-input text-sm"
            />
          </div>

          <div className="mt-4 pt-3 border-t border-black/[0.06] text-xs">
            <span className="text-emerald-700 font-semibold flex items-center justify-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">check_circle</span>
              Configured for {units} units · All platform modules unlocked
            </span>
          </div>
        </div>

        {/* Billing Duration Selector: switches the reflected plan card and WhatsApp quote label */}
        <div className="max-w-md mx-auto text-left">
          <label
            htmlFor="pricingBillingSelect"
            className="block text-xs font-bold uppercase tracking-wider text-on-surface-muted mb-2 text-center"
          >
            Select Subscription Duration
          </label>
          <select
            id="pricingBillingSelect"
            value={billing}
            onChange={(e) => setBilling(e.target.value)}
            className="w-full bg-white border border-black/[0.12] rounded-2xl px-4 py-3 text-body-sm font-bold text-on-surface shadow-xs focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 cursor-pointer"
          >
            {BILLING_DURATIONS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.extraMonths > 0
                  ? `${d.fullName} — +${d.extraMonths} Months Extra Offer (${d.totalMonths} Mos Total)`
                  : d.fullName}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Reflected Plan Card: dynamically shows active duration badge, bonus offer callout, features, and WhatsApp CTA */}
      <section className="py-8 md:py-14 px-4 sm:px-margin-mobile md:px-margin-desktop bg-surface">
        <div className="max-w-xl mx-auto">
          <div className="ios-card p-7 md:p-8 flex flex-col justify-between transition-all border-2 border-primary relative shadow-apple-hero ring-4 ring-primary/10">
            {selectedDuration?.badge && (
              <div
                className={`absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white text-xs font-bold px-3.5 py-1 rounded-full uppercase tracking-wider shadow-sm ${
                  selectedDuration.extraMonths > 0 ? "bg-emerald-600" : "bg-primary"
                }`}
              >
                {selectedDuration.badge}
              </div>
            )}
            <div>
              <h3 className="text-xl md:text-2xl font-bold text-on-surface mb-1 font-display">
                {selectedPlan.name}
              </h3>
              <p className="text-body-sm text-on-surface-variant mb-5 leading-snug">
                {selectedPlan.desc}
              </p>

              {selectedDuration.extraMonths > 0 && (
                <div className="mb-5 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-emerald-900">
                  <span className="material-symbols-outlined text-emerald-700 text-[20px] shrink-0">
                    celebration
                  </span>
                  <span>
                    36 Months Special Offer: Choose 36 months &amp; get <strong>4 months extra free</strong> ({selectedDuration.totalMonths} months total validity)!
                  </span>
                </div>
              )}

              <div className="mb-6 pb-5 border-b border-black/[0.05]">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="text-[28px] md:text-[32px] leading-tight font-bold text-on-surface font-display">
                    {selectedPlan.headline}
                  </span>
                  <span className="text-body-sm text-on-surface-variant font-medium">
                    · {selectedPlan.period}
                  </span>
                </div>
                <div className="text-xs text-primary font-bold mt-2">
                  Tailored for {units} residential units
                </div>
                <div className="mt-3 space-y-1.5 bg-surface-container-low p-3 rounded-xl border border-black/[0.05]">
                  {selectedPlan.highlights.map((h) => (
                    <div key={h} className="text-[12px] text-on-surface-variant flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[14px] text-primary">check_small</span>
                      <span>{h}</span>
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary mb-3">
                All Platform Features Included:
              </p>
              <ul className="space-y-2.5 mb-7">
                {INCLUDED_FEATURES.map((f) => (
                  <li key={f} className="flex items-center text-body-sm text-on-surface gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-primary-light text-primary flex items-center justify-center shrink-0 text-xs font-bold">
                      ✓
                    </span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <a
              href={buildWhatsAppUrl(selectedPlan.waLabel)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3.5 px-4 rounded-full text-body-sm font-semibold text-center no-underline transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2 bg-primary text-white shadow-[0_2px_12px_rgba(0,105,72,0.25)] hover:bg-primary-hover"
            >
              <span>Get Instant Quote on WhatsApp</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </a>
          </div>

          {/* Alternative Contact Strip */}
          <div className="mt-10 text-center text-body-sm text-on-surface-variant">
            Prefer email or a phone call?{" "}
            <Link to="/contact" className="text-primary font-semibold hover:underline">
              Contact our team
            </Link>{" "}
            or call{" "}
            <a href="tel:+919106269655" className="text-on-surface font-semibold hover:text-primary">
              +91 91062 69655
            </a>
            .
          </div>
        </div>
      </section>
    </main>
  );
}
