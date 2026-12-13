import { useState } from "react";
import { Link } from "react-router-dom";
import SEO from "../../components/SEO";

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

const WHATSAPP_NUMBER = "919106269655";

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
      description: "Annual uninterrupted society management access with best-value pricing.",
    },
  ],
};

export default function PricingPage() {
  const [billing, setBilling] = useState("yearly"); // "semi_annual" | "yearly"
  const [units, setUnits] = useState(150);
  const [societyName, setSocietyName] = useState("");

  const buildWhatsAppUrl = (planLabel) => {
    const cleanSociety = societyName.trim();
    const message = cleanSociety
      ? `Hi ResidentOne team, I would like to get an instant quote for ${cleanSociety} (~${units} units, ${planLabel}).`
      : `Hi ResidentOne team, I would like to get an instant quote for our residential society (~${units} units, ${planLabel}).`;
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  };

  const plans = [
    {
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
      popular: false,
      waLabel: "6 Months Plan",
    },
    {
      id: "yearly",
      name: "12 Months (Annual)",
      desc: "Uninterrupted annual coverage with priority onboarding and best-value rates.",
      headline: "Best Value Quote",
      period: "annual billing",
      highlights: [
        "Lowest effective per-unit rate",
        "Priority data migration & committee onboarding",
        "Dedicated WhatsApp & phone support",
      ],
      popular: true,
      waLabel: "12 Months (Annual) Plan",
    },
  ];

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

        {/* Unit Selector Configurator */}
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

        {/* Billing Toggle */}
        <div className="inline-flex gap-1 bg-surface-container p-1 rounded-full border border-black/[0.04]">
          <button
            type="button"
            className={`px-6 py-2 rounded-full text-body-sm font-semibold cursor-pointer transition-all ${
              billing === "semi_annual"
                ? "bg-white text-primary shadow-xs"
                : "bg-transparent text-on-surface-variant hover:text-on-surface"
            }`}
            onClick={() => setBilling("semi_annual")}
          >
            6 Months
          </button>
          <button
            type="button"
            className={`px-6 py-2 rounded-full text-body-sm font-semibold cursor-pointer transition-all flex items-center gap-2 ${
              billing === "yearly"
                ? "bg-white text-primary shadow-xs"
                : "bg-transparent text-on-surface-variant hover:text-on-surface"
            }`}
            onClick={() => setBilling("yearly")}
          >
            <span>12 Months (Annual)</span>
            <span className="text-[10px] bg-primary-light text-primary px-2 py-0.5 rounded-full font-bold">
              Best Value
            </span>
          </button>
        </div>
      </section>

      {/* Plan Cards */}
      <section className="py-8 md:py-14 px-4 sm:px-margin-mobile md:px-margin-desktop bg-surface">
        <div className="max-w-4xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
            {plans.map((plan) => {
              const isSelected = billing === plan.id;
              return (
                <div
                  key={plan.id}
                  className={`ios-card p-7 md:p-8 flex flex-col justify-between transition-all ${
                    isSelected || plan.popular
                      ? isSelected
                        ? "border-2 border-primary relative shadow-apple-hero md:-translate-y-2 ring-4 ring-primary/10"
                        : "border border-primary/35 relative"
                      : "border border-black/[0.06]"
                  }`}
                >
                  {plan.popular && (
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-primary text-white text-xs font-bold px-3.5 py-1 rounded-full uppercase tracking-wider shadow-sm">
                      Best Value · Annual
                    </div>
                  )}
                  <div>
                    <h3 className="text-xl md:text-2xl font-bold text-on-surface mb-1 font-display">
                      {plan.name}
                    </h3>
                    <p className="text-body-sm text-on-surface-variant mb-5 min-h-[40px] leading-snug">
                      {plan.desc}
                    </p>
                    <div className="mb-6 pb-5 border-b border-black/[0.05]">
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span className="text-[28px] md:text-[32px] leading-tight font-bold text-on-surface font-display">
                          {plan.headline}
                        </span>
                        <span className="text-body-sm text-on-surface-variant font-medium">
                          · {plan.period}
                        </span>
                      </div>
                      <div className="text-xs text-primary font-bold mt-2">
                        Tailored for {units} residential units
                      </div>
                      <div className="mt-3 space-y-1.5 bg-surface-container-low p-3 rounded-xl border border-black/[0.05]">
                        {plan.highlights.map((h) => (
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
                    href={buildWhatsAppUrl(plan.waLabel)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-full py-3.5 px-4 rounded-full text-body-sm font-semibold text-center no-underline transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2 ${
                      isSelected || plan.popular
                        ? "bg-primary text-white shadow-[0_2px_12px_rgba(0,105,72,0.25)] hover:bg-primary-hover"
                        : "bg-surface-container text-on-surface hover:bg-surface-container-high"
                    }`}
                  >
                    <span>Get Instant Quote</span>
                    <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                  </a>
                </div>
              );
            })}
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
