/**
 * @file PricingPage.js
 * @description Custom-quote page for residential societies. Visitors pick a
 * subscription duration, review the plan summary, and click "Get Instant
 * Quote" to open a popup form (society name, city, state, unit count, and
 * optional contact details). Submitting opens a WhatsApp deep link to sales
 * with all of those details pre-filled in the message.
 *
 * Layout: flat editorial canvas matching the landing page — tinted hero with a
 * hand-drawn billing illustration, hairline-ruled duration selectors and a plain
 * bordered plan summary.
 *
 * SEO & Schema:
 * - Renders `<SEO>` with canonical path `/pricing` and a `WebPage`/`Service`
 *   JSON-LD schema (`pricingSchema`) so search engines index the custom-quote
 *   plans without triggering e-commerce Product/Merchant snippet errors.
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
import { getSavedReferralCode } from "../../lib/referralAttribution";
import { trackFreelancerEvent } from "../../lib/freelancers";
import { BillingIllustration } from "./Illustrations";
import {
  CrossedWord,
  HandNote,
  HandTick,
  ScribbleUnderline,
  Stamp,
} from "../../components/PencilNotes";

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

// Steps shown in the hero strip explaining the quote popup flow.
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

// JSON-LD WebPage + Service schema describing ResidentOne's custom-quote subscription plans
// without triggering e-commerce Product/Merchant listing validation errors for missing fixed prices.
const pricingSchema = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: "ResidentOne Society Management Plans & Custom Quote",
  url: "https://www.residentone.in/pricing",
  description:
    "Tailored per-unit society management plans with all platform features included, zero setup fees, and dedicated onboarding support.",
  mainEntity: {
    "@type": "Service",
    name: "ResidentOne Society Management Software",
    serviceType: "Residential Society & Apartment Management Platform",
    provider: {
      "@type": "Organization",
      name: "ResidentOne",
      url: "https://www.residentone.in/",
    },
    areaServed: "IN",
    description:
      "Custom per-unit subscription plans (6, 12, 24, and 36+4 months) with full access to billing, gate security, helpdesk, and community tools.",
  },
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
    const savedRef = getSavedReferralCode();
    if (savedRef) {
      lines.push(`Referral Code: ${savedRef}`);
      trackFreelancerEvent(savedRef, "WHATSAPP_QUOTE");
    }

    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(url, "_blank", "noopener,noreferrer");
    setQuoteOpen(false);
  };

  const quoteLabelClass = "block text-[11px] font-bold uppercase tracking-wider text-on-surface-muted mb-1.5";

  return (
    <div className="bg-white">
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

      {/* Hero: editorial copy beside the billing illustration, steps strip below */}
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
              Tailored society plans
            </p>
            <h1 className="mt-5 font-display text-[38px] font-bold leading-[1.06] tracking-[-0.03em] text-on-surface sm:text-[46px] lg:text-[54px]">
              Custom pricing built around{" "}
              <span className="text-primary">
                <ScribbleUnderline>your society</ScribbleUnderline>.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-[1.65] text-on-surface-variant">
              Pay only for the units you manage with no minimum houses required. Every plan
              unlocks all platform features with <span className="marker-highlight">zero setup fees</span> or hidden charges.
            </p>

            {/* Trust anchors */}
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs font-semibold text-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="material-symbols-outlined text-[17px] text-primary">
                  verified
                </span>
                Zero setup fees
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="material-symbols-outlined text-[17px] text-primary">
                  apps
                </span>
                All features included
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="material-symbols-outlined text-[17px] text-primary">
                  support_agent
                </span>
                Dedicated onboarding
              </span>
            </div>

            <p className="mt-6 text-body-sm text-on-surface-variant">
              No <CrossedWord correction="₹0, honestly">setup fee</CrossedWord> hiding in the
              fine print.
            </p>
          </div>

          <div className="lg:col-span-6">
            <BillingIllustration className="mx-auto h-auto w-full max-w-[540px]" />
          </div>
        </div>

        {/* How quotes work: three hairline steps beside the primary action */}
        <div className="mx-auto max-w-container px-4 sm:px-6 md:px-8">
          <div className="grid gap-8 border-t border-black/[0.08] py-8 md:grid-cols-12 md:items-center">
            <div className="grid gap-6 sm:grid-cols-3 md:col-span-8">
              {quoteSteps.map((step, i) => (
                <div key={step.title} className="flex items-start gap-3">
                  <span className="pt-0.5 font-display text-sm font-bold text-primary">{`0${i + 1}`}</span>
                  <span>
                    <span className="flex items-center gap-1.5 text-body-sm font-semibold text-on-surface">
                      <span aria-hidden="true" className="material-symbols-outlined text-[17px] text-on-surface-muted">
                        {step.icon}
                      </span>
                      {step.title}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-on-surface-variant">
                      {step.desc}
                    </span>
                  </span>
                </div>
              ))}
            </div>
            <div className="md:col-span-4 md:justify-self-end">
              <HandNote text="takes 30 seconds — we reply on WhatsApp" className="mb-3 -rotate-2 md:text-right" />
              <button
                type="button"
                onClick={() => setQuoteOpen(true)}
                className="group inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded bg-primary px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover sm:w-auto"
              >
                <span>Get Instant Quote</span>
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[18px] transition-transform duration-150 group-hover:translate-x-0.5"
                >
                  arrow_forward
                </span>
              </button>
              <p className="mt-2 text-[11px] text-on-surface-muted md:text-right">
                No payment now — just share your society details.
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Duration selector + plan summary */}
      <section className="bg-white py-14 md:py-20">
        <div className="mx-auto max-w-container px-4 sm:px-6 md:px-8">
          <div className="mx-auto max-w-5xl">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="flex items-center gap-3 text-sm font-semibold text-primary">
                  <span aria-hidden="true" className="h-px w-7 bg-primary" />
                  Choose a duration
                </p>
                <h2 className="mt-3 font-display text-[28px] font-bold leading-[1.1] tracking-[-0.02em] text-on-surface md:text-[36px]">
                  Pick how long you want to <ScribbleUnderline>run</ScribbleUnderline>.
                </h2>
              </div>
              <div className="flex flex-col gap-1.5 md:items-end">
                <span className="text-xs font-semibold text-primary">
                  {selectedDuration.totalMonths} months total validity
                </span>
                <HandNote text="most societies pick 12 months" className="rotate-1" />
              </div>
            </div>

            {/* Duration buttons: flat bordered cells, emerald border when active */}
            <div
              className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4"
              role="group"
              aria-label="Subscription duration"
            >
              {BILLING_DURATIONS.map((d) => {
                const isActive = billing === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setBilling(d.id)}
                    className={`relative flex cursor-pointer flex-col items-start gap-1 rounded-md border p-4 text-left transition-colors duration-150 ${
                      isActive
                        ? "border-primary bg-primary-light/60"
                        : "border-black/[0.10] bg-white hover:border-primary/40"
                    }`}
                  >
                    {d.badge && (
                      <span
                        className={`mb-1.5 inline-flex rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                          d.extraMonths > 0
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                            : "border-primary/25 bg-white text-primary"
                        }`}
                      >
                        {d.badge}
                      </span>
                    )}
                    <span
                      className={`font-display text-base font-bold leading-tight ${
                        isActive ? "text-primary" : "text-on-surface"
                      }`}
                    >
                      {d.name}
                    </span>
                    <span className="text-xs leading-snug text-on-surface-variant">{d.subTitle}</span>
                    <span className="mt-1 text-[11px] font-semibold text-on-surface-muted">
                      {d.totalMonths} mos total{d.extraMonths > 0 ? ` · +${d.extraMonths} extra` : ""}
                    </span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="material-symbols-outlined absolute right-3 top-3 text-[20px] text-primary"
                      >
                        check_circle
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Plan summary: flat bordered sheet with an emerald top rule */}
            <div className="mx-auto mt-8 max-w-5xl rounded-md border border-black/[0.12] border-t-2 border-t-primary bg-white">
              <div className="grid gap-10 p-6 sm:p-8 lg:grid-cols-12 lg:p-10">
                {/* Left: active plan summary */}
                <div key={selectedPlan.id} className="animate-fade-slide-up lg:col-span-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h3 className="font-display text-xl font-bold leading-snug text-on-surface md:text-2xl">
                      {selectedPlan.name}
                    </h3>
                    <Stamp text="₹0 setup" className="mt-1 shrink-0" />
                  </div>
                  <p className="mt-2 text-body-sm leading-snug text-on-surface-variant">
                    {selectedPlan.desc}
                  </p>

                  {selectedDuration.extraMonths > 0 && (
                    <div className="mt-5 flex items-center gap-2.5 rounded border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
                      <span aria-hidden="true" className="material-symbols-outlined shrink-0 text-[20px] text-emerald-700">
                        celebration
                      </span>
                      <span>
                        36 Months Special Offer: Choose 36 months &amp; get 4 months extra free (
                        {selectedDuration.totalMonths} months total validity)!
                      </span>
                    </div>
                  )}

                  <div className="mt-5 flex flex-wrap items-baseline gap-2 border-t border-black/[0.08] pt-5">
                    <span className="font-display text-[28px] font-bold leading-tight text-on-surface md:text-[32px]">
                      {selectedPlan.headline}
                    </span>
                    <span className="text-body-sm font-medium text-on-surface-variant">
                      · {selectedPlan.period}
                    </span>
                  </div>
                  <div className="mt-4 space-y-2">
                    {selectedPlan.highlights.map((h) => (
                      <div key={h} className="flex items-start gap-2 text-[12px] leading-snug text-on-surface-variant">
                        <HandTick className="mt-[1px] h-[13px] w-[16px]" />
                        <span>{h}</span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setQuoteOpen(true)}
                    className="group mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded bg-primary px-4 py-3.5 text-body-sm font-semibold text-white transition-colors hover:bg-primary-hover"
                  >
                    <span>Get Instant Quote on WhatsApp</span>
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-[18px] transition-transform duration-150 group-hover:translate-x-0.5"
                    >
                      arrow_forward
                    </span>
                  </button>
                </div>

                {/* Right: everything included, as a two-column checklist */}
                <div className="lg:col-span-7 lg:border-l lg:border-black/[0.08] lg:pl-10">
                  <p className="flex items-center gap-3 text-sm font-semibold text-primary">
                    <span aria-hidden="true" className="h-px w-7 bg-primary" />
                    All platform features included
                  </p>
                  <ul className="mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                    {INCLUDED_FEATURES.map((f) => (
                      <li key={f} className="flex items-start gap-2.5 text-body-sm text-on-surface">
                        <HandTick className="mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Alternative contact strip */}
            <p className="mt-8 text-center text-body-sm text-on-surface-variant">
              Prefer email or a phone call?{" "}
              <Link to="/contact" className="font-semibold text-primary hover:underline">
                Contact our team
              </Link>{" "}
              or call{" "}
              <a href="tel:+919106269655" className="font-semibold text-on-surface hover:text-primary">
                +91 91062 69655
              </a>
              .
            </p>
          </div>
        </div>
      </section>

      {/* Quote popup: collects society details, then sends them as one WhatsApp message */}
      {quoteOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/45 p-3 sm:items-center sm:p-6"
          onClick={() => setQuoteOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Get an instant quote"
        >
          <div
            className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-lg border border-black/[0.10] bg-white p-6 shadow-[0_20px_60px_rgba(0,35,22,0.22)] animate-fade-slide-up sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-primary/20 bg-primary-light text-primary">
                  <span aria-hidden="true" className="material-symbols-outlined text-[22px]">
                    chat
                  </span>
                </span>
                <div>
                  <h2 className="font-display text-xl font-bold leading-tight text-on-surface">
                    Get Your Instant Quote
                  </h2>
                  <p className="mt-0.5 text-xs font-semibold text-primary">{selectedPlan.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuoteOpen(false)}
                aria-label="Close quote form"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded border border-black/[0.10] bg-white text-on-surface-variant transition-colors hover:bg-surface-container-low"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[19px]">
                  close
                </span>
              </button>
            </div>

            <form onSubmit={handleQuoteSubmit} className="mt-6 space-y-4">
              <div>
                <label className={quoteLabelClass} htmlFor="quoteSocietyName">
                  Society Name
                </label>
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
                  <label className={quoteLabelClass} htmlFor="quoteCity">
                    City
                  </label>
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
                  <label className={quoteLabelClass} htmlFor="quoteState">
                    State
                  </label>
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
                <label className={quoteLabelClass} htmlFor="quoteUnits">
                  Number of Units
                </label>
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
                <label className={quoteLabelClass} htmlFor="quoteDuration">
                  Subscription Duration
                </label>
                <div className="relative">
                  <select
                    id="quoteDuration"
                    name="duration"
                    value={billing}
                    onChange={(e) => setBilling(e.target.value)}
                    className="ios-input cursor-pointer appearance-none pr-10"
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
                    <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                      expand_more
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={quoteLabelClass} htmlFor="quoteContactName">
                    Your Name (Optional)
                  </label>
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
                  <label className={quoteLabelClass} htmlFor="quotePhone">
                    Phone / WhatsApp (Optional)
                  </label>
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
                className="group inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded bg-primary px-6 py-3.5 text-body-sm font-semibold text-white transition-colors hover:bg-primary-hover"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                  chat
                </span>
                <span>Send Details on WhatsApp</span>
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[18px] transition-transform duration-150 group-hover:translate-x-0.5"
                >
                  arrow_forward
                </span>
              </button>
              <p className="text-center text-[11px] leading-relaxed text-on-surface-muted">
                You'll be redirected to WhatsApp with these details pre-filled in one message to our team.
              </p>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
