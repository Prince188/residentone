/**
 * @file PricingPage.js
 * @description Custom-quote page for residential societies. Visitors pick a
 * subscription duration, review the plan summary, and click "Get Instant
 * Quote" to open a popup form (society name, city, state, unit count, and
 * optional contact details). Submitting opens a WhatsApp deep link to sales
 * with all of those details pre-filled in the message.
 *
 * SEO & Schema:
 * - Renders `<SEO>` with canonical path `/pricing` and a `Product` JSON-LD
 *   schema (`pricingSchema`) enumerating the four subscription duration offers.
 *
 * State & User Flows:
 * - `billing`: active duration key (`"semi_annual" | "yearly" | "24months" | "36months"`),
 *   chosen with the duration cards and reflected in the plan summary + quote popup.
 * - `quoteOpen` / `quoteForm`: quote popup visibility and its society/contact
 *   fields, submitted as a composed WhatsApp message to the sales number.
 * - Also exports `INCLUDED_FEATURES` so other views can reuse the feature list.
 */
import { useState, useEffect } from "react";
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

// Steps shown in the hero card explaining the quote popup flow.
const quoteSteps = [
  {
    icon: "edit_note",
    title: "Tell us about your society",
    desc: "Society name, city, state, and number of units.",
  },
  {
    icon: "schedule",
    title: "Pick a duration below",
    desc: "6 months to 3 years — with 4 bonus months on the longest plan.",
  },
  {
    icon: "chat",
    title: "Get your quote on WhatsApp",
    desc: "Your details arrive pre-filled in one message to our team.",
  },
];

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

// Baseline empty quote-popup payload, reused to reset the form after sending.
const INITIAL_QUOTE_FORM = {
  societyName: "",
  city: "",
  state: "",
  units: "",
  contactName: "",
  phone: "",
};

export default function PricingPage() {
  const [billing, setBilling] = useState("yearly"); // "semi_annual" | "yearly" | "24months" | "36months"
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteForm, setQuoteForm] = useState(INITIAL_QUOTE_FORM);

  // Lock background scrolling and allow Escape to dismiss while the popup is open.
  useEffect(() => {
    if (!quoteOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setQuoteOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [quoteOpen]);

  // Keep every quote popup input controlled via its `name` attribute.
  const handleQuoteChange = (e) => {
    setQuoteForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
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

  // Compose the full quote request (society, location, size, duration, and any
  // contact details provided) and open it as a pre-filled WhatsApp message to
  // the sales number, then close the popup.
  const handleQuoteSubmit = (e) => {
    e.preventDefault();
    const lines = [
      "Hi ResidentOne team, I would like to get an instant quote for our residential society.",
      "",
      `Society: ${quoteForm.societyName.trim()}`,
      `City: ${quoteForm.city.trim()}`,
      `State: ${quoteForm.state.trim()}`,
      `Units: ${quoteForm.units.trim()}`,
      `Duration: ${selectedPlan.waLabel}`,
    ];
    if (quoteForm.contactName.trim()) lines.push(`Contact Person: ${quoteForm.contactName.trim()}`);
    if (quoteForm.phone.trim()) lines.push(`Phone / WhatsApp: ${quoteForm.phone.trim()}`);

    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(url, "_blank", "noopener,noreferrer");
    setQuoteOpen(false);
  };

  const quoteLabelClass = "block text-[11px] font-bold uppercase tracking-wider text-on-surface-muted mb-1.5";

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

      {/* Hero panel: headline + trust anchors beside the how-quotes-work card */}
      <section className="relative overflow-hidden pt-28 pb-10 md:pt-36 md:pb-14">
        <div aria-hidden="true" className="pointer-events-none absolute -top-16 right-[12%] h-80 w-80 rounded-full bg-primary/[0.07] blur-[90px]" />
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-emerald-300/[0.12] blur-[100px]" />

        <div className="relative mx-auto max-w-container px-4 sm:px-margin-mobile md:px-margin-desktop">
          <div className="grid items-center gap-10 rounded-[28px] border border-black/[0.06] bg-white/70 px-5 py-10 shadow-[0_24px_60px_rgba(0,35,22,0.08)] backdrop-blur-xl sm:px-8 md:px-12 md:py-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="text-xs font-bold text-primary uppercase tracking-widest bg-primary-light px-3.5 py-1 rounded-full border border-primary/15 inline-block mb-4">
                Tailored Society Plans
              </span>
              <h1 className="text-[32px] md:text-[44px] lg:text-[50px] leading-[1.1] font-bold text-on-surface mb-4 font-display">
                Custom Pricing Built Around <span className="text-gradient-emerald">Your Society</span>
              </h1>
              <p className="text-body-md md:text-body-lg text-on-surface-variant max-w-xl mb-6 leading-relaxed">
                Pay only for the units you manage with <strong>no minimum houses required</strong>. Every
                plan unlocks <strong>all platform features</strong> with zero setup fees or hidden charges.
              </p>

              {/* Trust anchors as clean inline checks */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-on-surface-variant">
                <span className="inline-flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-primary">verified</span>
                  Zero Setup Fees
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-primary">apps</span>
                  All Features Included
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-primary">support_agent</span>
                  Dedicated Onboarding Support
                </span>
              </div>
            </div>

            {/* How quotes work: three steps into the quote popup */}
            <div className="rounded-[24px] border border-black/[0.06] bg-white p-6 shadow-[0_16px_40px_rgba(0,35,22,0.08)] lg:col-span-5">
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-muted">
                How quotes work
              </p>
              <ol className="mt-5 space-y-4">
                {quoteSteps.map((step, i) => (
                  <li key={step.title} className="flex items-start gap-3.5">
                    <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <span className="material-symbols-outlined text-[20px]">{step.icon}</span>
                      <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-white">
                        {i + 1}
                      </span>
                    </span>
                    <span>
                      <span className="block text-body-sm font-bold text-on-surface">{step.title}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-on-surface-variant">{step.desc}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <button
                type="button"
                onClick={() => setQuoteOpen(true)}
                className="ios-btn-primary group mt-6 w-full cursor-pointer px-6 py-3.5 text-body-sm shadow-[0_4px_16px_rgba(0,105,72,0.25)]"
              >
                <span>Get Instant Quote</span>
                <span className="material-symbols-outlined text-[18px] transition-transform duration-200 group-hover:translate-x-1">
                  arrow_forward
                </span>
              </button>
              <p className="mt-3 text-center text-[11px] text-on-surface-muted">
                No payment now — just share your society details.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Duration cards + reflected plan summary */}
      <section className="py-10 md:py-14 px-4 sm:px-margin-mobile md:px-margin-desktop">
        <div className="max-w-container mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5 max-w-5xl mx-auto">
            <h2 className="text-xs font-bold uppercase tracking-wider text-on-surface-muted">
              Select Subscription Duration
            </h2>
            <span className="text-xs font-semibold text-primary">
              {selectedDuration.totalMonths} months total validity
            </span>
          </div>

          {/* Duration selector cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 max-w-5xl mx-auto mb-8" role="group" aria-label="Subscription duration">
            {BILLING_DURATIONS.map((d) => {
              const isActive = billing === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setBilling(d.id)}
                  className={`relative flex flex-col items-start gap-1 rounded-2xl border p-4 text-left transition-all duration-200 cursor-pointer ${
                    isActive
                      ? "border-primary bg-primary/[0.05] shadow-[0_12px_30px_rgba(0,105,72,0.14)] ring-2 ring-primary/25"
                      : "border-black/[0.08] bg-white shadow-2xs hover:border-primary/30 hover:shadow-[0_12px_30px_rgba(0,35,22,0.06)]"
                  }`}
                >
                  {d.badge && (
                    <span
                      className={`mb-1.5 inline-flex rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white ${
                        d.extraMonths > 0 ? "bg-emerald-600" : "bg-primary"
                      }`}
                    >
                      {d.badge}
                    </span>
                  )}
                  <span className={`font-display text-base font-bold leading-tight ${isActive ? "text-primary" : "text-on-surface"}`}>
                    {d.name}
                  </span>
                  <span className="text-xs text-on-surface-variant leading-snug">{d.subTitle}</span>
                  <span className="mt-1 text-[11px] font-semibold text-on-surface-muted">
                    {d.totalMonths} mos total{d.extraMonths > 0 ? ` · +${d.extraMonths} extra` : ""}
                  </span>
                  {isActive && (
                    <span className="material-symbols-outlined absolute right-3 top-3 text-[20px] text-primary">check_circle</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Plan summary card: quote highlights + CTA beside the full features checklist */}
          <div className="relative mx-auto max-w-5xl rounded-[28px] border-2 border-primary bg-white p-7 shadow-[0_24px_60px_rgba(0,35,22,0.10)] ring-4 ring-primary/10 md:p-10">
            {selectedDuration?.badge && (
              <div
                className={`absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white text-xs font-bold px-3.5 py-1 rounded-full uppercase tracking-wider shadow-sm ${
                  selectedDuration.extraMonths > 0 ? "bg-emerald-600" : "bg-primary"
                }`}
              >
                {selectedDuration.badge}
              </div>
            )}

            <div className="grid gap-10 lg:grid-cols-12">
              {/* Left: active plan summary (re-animates on duration change) */}
              <div key={selectedPlan.id} className="animate-fade-slide-up lg:col-span-5">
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

                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="text-[28px] md:text-[32px] leading-tight font-bold text-on-surface font-display">
                    {selectedPlan.headline}
                  </span>
                  <span className="text-body-sm text-on-surface-variant font-medium">
                    · {selectedPlan.period}
                  </span>
                </div>
                <div className="mt-3 mb-6 space-y-1.5 bg-surface-container-low p-3 rounded-xl border border-black/[0.05]">
                  {selectedPlan.highlights.map((h) => (
                    <div key={h} className="text-[12px] text-on-surface-variant flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[14px] text-primary">check_small</span>
                      <span>{h}</span>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setQuoteOpen(true)}
                  className="group w-full py-3.5 px-4 rounded-full text-body-sm font-semibold text-center transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2 bg-primary text-white shadow-[0_4px_16px_rgba(0,105,72,0.25)] hover:bg-primary-hover cursor-pointer"
                >
                  <span>Get Instant Quote on WhatsApp</span>
                  <span className="material-symbols-outlined text-[18px] transition-transform duration-200 group-hover:translate-x-1">arrow_forward</span>
                </button>
              </div>

              {/* Right: everything included, as a two-column checklist */}
              <div className="lg:col-span-7 lg:border-l lg:border-black/[0.06] lg:pl-10">
                <p className="text-xs font-bold uppercase tracking-wider text-primary mb-4">
                  All Platform Features Included:
                </p>
                <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                  {INCLUDED_FEATURES.map((f) => (
                    <li key={f} className="flex items-start text-body-sm text-on-surface gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-light text-primary">
                        <span className="material-symbols-outlined text-[14px]">check</span>
                      </span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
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

      {/* Quote popup: collects society details, then sends them as one WhatsApp message */}
      {quoteOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-inverse-surface/40 p-3 backdrop-blur-sm sm:items-center sm:p-6"
          onClick={() => setQuoteOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Get an instant quote"
        >
          <div
            className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-[28px] border border-black/[0.06] bg-white p-6 shadow-[0_24px_60px_rgba(0,35,22,0.25)] animate-fade-slide-up sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <span className="material-symbols-outlined text-[22px]">chat</span>
                </span>
                <div>
                  <h2 className="text-xl font-bold leading-tight text-on-surface font-display">
                    Get Your Instant Quote
                  </h2>
                  <p className="mt-0.5 text-xs font-semibold text-primary">
                    {selectedPlan.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuoteOpen(false)}
                aria-label="Close quote form"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-black/[0.08] bg-white text-on-surface-variant transition-all hover:bg-surface-container active:scale-95"
              >
                <span className="material-symbols-outlined text-[19px]">close</span>
              </button>
            </div>

            <form onSubmit={handleQuoteSubmit} className="mt-6 space-y-4">
              <div>
                <label className={quoteLabelClass} htmlFor="quoteSocietyName">Society Name</label>
                <input
                  id="quoteSocietyName"
                  name="societyName"
                  type="text"
                  autoFocus
                  required
                  placeholder="e.g. Green Valley Residency"
                  value={quoteForm.societyName}
                  onChange={handleQuoteChange}
                  className="ios-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={quoteLabelClass} htmlFor="quoteCity">City</label>
                  <input
                    id="quoteCity"
                    name="city"
                    type="text"
                    required
                    placeholder="e.g. Surat"
                    value={quoteForm.city}
                    onChange={handleQuoteChange}
                    className="ios-input"
                  />
                </div>
                <div>
                  <label className={quoteLabelClass} htmlFor="quoteState">State</label>
                  <input
                    id="quoteState"
                    name="state"
                    type="text"
                    required
                    placeholder="e.g. Gujarat"
                    value={quoteForm.state}
                    onChange={handleQuoteChange}
                    className="ios-input"
                  />
                </div>
              </div>

              <div>
                <label className={quoteLabelClass} htmlFor="quoteUnits">Number of Units</label>
                <input
                  id="quoteUnits"
                  name="units"
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  required
                  placeholder="e.g. 150"
                  value={quoteForm.units}
                  onChange={handleQuoteChange}
                  className="ios-input"
                />
              </div>

              <div>
                <label className={quoteLabelClass} htmlFor="quoteDuration">Subscription Duration</label>
                <div className="relative">
                  <select
                    id="quoteDuration"
                    name="duration"
                    value={billing}
                    onChange={(e) => setBilling(e.target.value)}
                    className="ios-input appearance-none pr-10 cursor-pointer"
                  >
                    {BILLING_DURATIONS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.extraMonths > 0
                          ? `${d.fullName} — +${d.extraMonths} Months Extra Offer (${d.totalMonths} Mos Total)`
                          : d.fullName}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-on-surface-variant">
                    <span className="material-symbols-outlined text-[20px]">expand_more</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={quoteLabelClass} htmlFor="quoteContactName">Your Name (Optional)</label>
                  <input
                    id="quoteContactName"
                    name="contactName"
                    type="text"
                    placeholder="e.g. Rahul Sharma"
                    value={quoteForm.contactName}
                    onChange={handleQuoteChange}
                    className="ios-input"
                  />
                </div>
                <div>
                  <label className={quoteLabelClass} htmlFor="quotePhone">Phone / WhatsApp (Optional)</label>
                  <input
                    id="quotePhone"
                    name="phone"
                    type="tel"
                    placeholder="e.g. 98XXX XXXXX"
                    value={quoteForm.phone}
                    onChange={handleQuoteChange}
                    className="ios-input"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="ios-btn-primary group w-full cursor-pointer px-6 py-3.5 text-body-sm shadow-[0_4px_16px_rgba(0,105,72,0.25)]"
              >
                <span className="material-symbols-outlined text-[18px]">chat</span>
                <span>Send Details on WhatsApp</span>
                <span className="material-symbols-outlined text-[18px] transition-transform duration-200 group-hover:translate-x-1">arrow_forward</span>
              </button>
              <p className="text-center text-[11px] leading-relaxed text-on-surface-muted">
                You'll be redirected to WhatsApp with these details pre-filled in one message to our team.
              </p>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
