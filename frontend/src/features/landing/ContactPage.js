/**
 * @file ContactPage.js
 * @description Public sales, support, and inquiry page allowing prospective
 * housing societies and existing residents to submit a contact request or reach
 * the team directly via WhatsApp, email, phone, or headquarters location.
 *
 * Layout: contained glass hero panel with the response-time card promoted into
 * it, form card beside direct-contact cards, and a contained rounded map card.
 *
 * SEO & Schema:
 * - Renders `<SEO>` with canonical path `/contact` and a `ContactPage` JSON-LD
 *   schema embedding `Organization` contact details (`contactSchema`).
 *
 * State & User Flows:
 * - Tracks controlled form fields (`form`), submission lifecycle (`submitting`,
 *   `submitted`), and inline validation/API failure messages (`error`).
 * - Submitting posts to `POST /contact` via the shared Axios client; on success
 *   it resets the form and displays a confirmation state with a reset button.
 */
import { useState } from "react";
import SEO from "../../components/SEO";
import api from "../../lib/api";

// Support/sales WhatsApp number in E.164 digits without the leading "+".
const WHATSAPP_NUMBER = "919106269655";

// JSON-LD structured data exposing ResidentOne's organization contact metadata.
const contactSchema = {
  "@context": "https://schema.org",
  "@type": "ContactPage",
  name: "Contact ResidentOne",
  description:
    "Reach out to the ResidentOne team for sales, support, inquiries, or custom society quotes.",
  url: "https://residentone.app/contact",
  mainEntity: {
    "@type": "Organization",
    name: "ResidentOne",
    email: "support@residentone.in",
    telephone: "+91 91062 69655",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Surat",
      addressRegion: "Gujarat",
      addressCountry: "IN",
    },
  },
};

// Baseline empty form payload used for both initial state and post-submit reset.
const INITIAL_FORM = {
  name: "",
  email: "",
  phone: "",
  societyName: "",
  subject: "",
  message: "",
};

// Shared label styling for every form field.
const labelClass = "text-[11px] font-bold uppercase tracking-wider text-on-surface-muted";

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(INITIAL_FORM);

  // Keep all form inputs controlled by mapping each field's `name` attribute
  // directly to its corresponding key in the `form` state object.
  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  // Guard against duplicate submissions while a request is in flight, send the
  // inquiry payload to `/contact`, and surface the most specific backend error
  // message available (preferring the first field-level validation detail).
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setError("");
    try {
      await api.post("/contact", form);
      setSubmitted(true);
      setForm(INITIAL_FORM);
    } catch (err) {
      const apiDetails = err.response?.data?.error?.details;
      const firstDetail = Array.isArray(apiDetails) && apiDetails[0]?.message;
      const msg =
        firstDetail ||
        err.response?.data?.error?.message ||
        "Could not send your message right now. Please try again or reach us via WhatsApp or email.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col bg-surface min-h-screen">
      <SEO
        title="Contact Us & Get Society Quote"
        description="Get in touch with ResidentOne. Contact our sales and support team or request a custom society quote for your residential management committee."
        keywords={[
          "contact residentone",
          "society app support",
          "request society software quote",
          "apartment management sales inquiry",
        ]}
        canonicalPath="/contact"
        schema={contactSchema}
      />

      {/* Hero panel: headline beside the response-time promise card */}
      <section className="relative overflow-hidden pt-28 pb-12 md:pt-36 md:pb-16">
        <div aria-hidden="true" className="pointer-events-none absolute -top-16 right-[12%] h-80 w-80 rounded-full bg-primary/[0.07] blur-[90px]" />
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-emerald-300/[0.12] blur-[100px]" />

        <div className="relative mx-auto max-w-container px-4 sm:px-margin-mobile md:px-margin-desktop">
          <div className="grid items-center gap-10 rounded-[28px] border border-black/[0.06] bg-white/70 px-5 py-10 shadow-[0_24px_60px_rgba(0,35,22,0.08)] backdrop-blur-xl sm:px-8 md:px-12 md:py-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="text-xs font-bold text-primary uppercase tracking-widest bg-primary-light px-3.5 py-1 rounded-full border border-primary/15 inline-block mb-4">
                Direct Support &amp; Sales
              </span>
              <h1 className="text-[34px] md:text-[46px] lg:text-[52px] leading-[1.08] tracking-tight font-bold text-on-surface mb-4 font-display">
                We'd Love to <span className="text-gradient-emerald">Hear From You</span>
              </h1>
              <p className="text-body-md md:text-body-lg text-on-surface-variant max-w-xl leading-relaxed">
                Have questions about onboarding your society, custom pricing, or platform features? Send us a message and our team will respond promptly.
              </p>
            </div>

            {/* Response-time promise card, promoted from the contact column */}
            <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-primary-deep via-[#043C29] to-primary-deep p-6 text-white shadow-[0_20px_50px_rgba(0,35,22,0.18)] sm:p-7 lg:col-span-5">
              <div aria-hidden="true" className="pointer-events-none absolute -top-16 right-[10%] h-40 w-40 rounded-full bg-emerald-400/20 blur-3xl" />
              <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-emerald-300">
                <span className="material-symbols-outlined text-[22px]">timer</span>
              </span>
              <p className="relative mt-5 text-xs font-bold uppercase tracking-[0.18em] text-emerald-200">
                Response Time
              </p>
              <p className="relative mt-1.5 font-display text-3xl font-bold leading-tight md:text-4xl">
                Under 4 hours
              </p>
              <p className="relative mt-2 text-sm leading-relaxed text-white/70">
                Average reply across WhatsApp, email, and phone — whichever channel you pick.
              </p>
              <a
                href="tel:+919106269655"
                className="relative mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-primary-deep no-underline shadow-[0_12px_30px_rgba(0,0,0,0.25)] transition-all duration-150 hover:bg-emerald-50 active:scale-[0.97]"
              >
                <span className="material-symbols-outlined text-[17px]">call</span>
                +91 91062 69655
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Grid: pairs the interactive contact form (left) with quick-contact cards (right) */}
      <section className="max-w-container mx-auto px-4 sm:px-margin-mobile md:px-margin-desktop pb-14 w-full">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Contact Form Card: toggles between the editable inquiry form and the post-submit confirmation view */}
          <div className="rounded-[28px] border border-black/[0.06] bg-white p-6 shadow-[0_20px_50px_rgba(0,35,22,0.08)] md:col-span-7 md:p-10 lg:col-span-8">
            {!submitted ? (
              <>
                <div className="flex items-center gap-3.5 mb-6">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-deep to-primary text-white shadow-[0_8px_20px_rgba(0,105,72,0.30)]">
                    <span className="material-symbols-outlined text-[22px]">send</span>
                  </span>
                  <h2 className="text-2xl font-bold text-on-surface font-display">
                    Send us a message
                  </h2>
                </div>
                {error && (
                  <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-body-sm text-rose-700 flex items-start gap-2.5">
                    <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                      error
                    </span>
                    <span>{error}</span>
                  </div>
                )}
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="flex flex-col gap-1.5">
                      <label className={labelClass} htmlFor="fullName">
                        Full Name
                      </label>
                      <input
                        className="ios-input"
                        id="fullName"
                        name="name"
                        type="text"
                        placeholder="Rahul Sharma"
                        value={form.name}
                        onChange={handleChange}
                        required
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className={labelClass} htmlFor="emailAddress">
                        Email Address
                      </label>
                      <input
                        className="ios-input"
                        id="emailAddress"
                        name="email"
                        type="email"
                        placeholder="Enter your email"
                        value={form.email}
                        onChange={handleChange}
                        required
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="flex flex-col gap-1.5">
                      <label className={labelClass} htmlFor="phoneNumber">
                        Phone / WhatsApp (Optional)
                      </label>
                      <input
                        className="ios-input"
                        id="phoneNumber"
                        name="phone"
                        type="tel"
                        placeholder="Enter your number"
                        value={form.phone}
                        onChange={handleChange}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className={labelClass} htmlFor="societyName">
                        Society Name (Optional)
                      </label>
                      <input
                        className="ios-input"
                        id="societyName"
                        name="societyName"
                        type="text"
                        placeholder="e.g. Green Valley Residency"
                        value={form.societyName}
                        onChange={handleChange}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className={labelClass} htmlFor="subject">
                      Subject
                    </label>
                    <div className="relative">
                      <select
                        className="ios-input appearance-none pr-10"
                        id="subject"
                        name="subject"
                        value={form.subject}
                        onChange={handleChange}
                        required
                      >
                        <option value="" disabled hidden>
                          Select an inquiry topic
                        </option>
                        <option value="pricing">Society Pricing &amp; Custom Quotes</option>
                        <option value="demo">Product Walkthrough &amp; Onboarding</option>
                        <option value="support">Technical Support for Residents</option>
                        <option value="partnership">Agency &amp; Builder Partnership</option>
                        <option value="other">General Feedback</option>
                      </select>
                      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-on-surface-variant">
                        <span className="material-symbols-outlined text-[20px]">expand_more</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className={labelClass} htmlFor="message">
                      Message
                    </label>
                    <textarea
                      className="ios-input resize-y"
                      id="message"
                      name="message"
                      placeholder="Tell us about your residential society or requirements..."
                      rows="5"
                      value={form.message}
                      onChange={handleChange}
                      minLength={5}
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="ios-btn-primary group px-8 py-3.5 text-body-sm shadow-[0_4px_16px_rgba(0,105,72,0.25)] disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <span>{submitting ? "Sending..." : "Send Message"}</span>
                    <span className="material-symbols-outlined text-[18px] transition-transform duration-200 group-hover:translate-x-0.5">
                      {submitting ? "hourglass_top" : "send"}
                    </span>
                  </button>
                </form>
              </>
            ) : (
              <div className="text-center py-14 px-6">
                <div className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-gradient-to-br from-primary-deep to-primary text-white mx-auto mb-4 shadow-[0_12px_30px_rgba(0,105,72,0.35)]">
                  <span className="material-symbols-outlined text-[32px]">check_circle</span>
                </div>
                <h2 className="text-2xl font-bold text-on-surface mb-2 font-display">
                  Message Received!
                </h2>
                <p className="text-body-md text-on-surface-variant max-w-sm mx-auto mb-6">
                  Thank you for reaching out. Your message has been emailed to our team and a ResidentOne specialist will connect with you shortly.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="ios-btn-secondary px-6 py-2.5 text-body-sm"
                >
                  Send Another Message
                </button>
              </div>
            )}
          </div>

          {/* Direct Contact Cards: WhatsApp deep link, email, phone, and HQ address */}
          <div className="md:col-span-5 lg:col-span-4">
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-on-surface-muted mb-4">
              Or reach us directly
            </h2>
            <div className="flex flex-col gap-4">
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                  "Hi ResidentOne team, I have an inquiry about our residential society."
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-4 rounded-[24px] border border-emerald-500/25 bg-white p-5 shadow-[0_12px_30px_rgba(0,35,22,0.06)] no-underline transition-all duration-300 hover:-translate-y-0.5 hover:border-emerald-600/40 hover:shadow-[0_20px_50px_rgba(0,35,22,0.10)]"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 shadow-xs">
                  <span className="material-symbols-outlined text-[22px]">chat</span>
                </div>
                <div>
                  <h3 className="text-xs uppercase tracking-wider text-emerald-700 font-bold">
                    WhatsApp Sales &amp; Quote
                  </h3>
                  <span className="text-body-sm text-on-surface font-semibold mt-0.5 block">
                    Chat on WhatsApp (+91 91062 69655)
                  </span>
                </div>
                <span className="material-symbols-outlined ml-auto shrink-0 text-[18px] text-on-surface-muted transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary">
                  arrow_outward
                </span>
              </a>

              <div className="flex items-center gap-4 rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-[0_12px_30px_rgba(0,35,22,0.06)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_20px_50px_rgba(0,35,22,0.10)]">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-2xs">
                  <span className="material-symbols-outlined text-[22px]">mail</span>
                </div>
                <div>
                  <h3 className="text-xs uppercase tracking-wider text-on-surface-muted font-bold">
                    Email Us
                  </h3>
                  <a
                    href="mailto:support@residentone.in"
                    className="text-body-sm text-on-surface font-semibold mt-0.5 hover:text-primary transition-colors block underline decoration-primary/30"
                  >
                    support@residentone.in
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-4 rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-[0_12px_30px_rgba(0,35,22,0.06)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_20px_50px_rgba(0,35,22,0.10)]">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-2xs">
                  <span className="material-symbols-outlined text-[22px]">call</span>
                </div>
                <div>
                  <h3 className="text-xs uppercase tracking-wider text-on-surface-muted font-bold">
                    Phone Support
                  </h3>
                  <a
                    href="tel:+919106269655"
                    className="text-body-sm text-on-surface font-semibold mt-0.5 hover:text-primary transition-colors block underline decoration-primary/30"
                  >
                    +91 91062 69655
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-4 rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-[0_12px_30px_rgba(0,35,22,0.06)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_20px_50px_rgba(0,35,22,0.10)]">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-2xs">
                  <span className="material-symbols-outlined text-[22px]">location_on</span>
                </div>
                <div>
                  <h3 className="text-xs uppercase tracking-wider text-on-surface-muted font-bold">
                    Headquarters
                  </h3>
                  <p className="text-body-sm text-on-surface font-semibold mt-0.5">
                    Surat, Gujarat, India
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Headquarters Map: contained rounded card with a glass location caption */}
      <section className="mx-auto w-full max-w-container px-4 pb-20 sm:px-margin-mobile md:px-margin-desktop">
        <div className="relative h-64 overflow-hidden rounded-[28px] border border-black/[0.06] shadow-[0_20px_50px_rgba(0,35,22,0.08)] md:h-80">
          <iframe
            title="ResidentOne Office - Surat"
            src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d235013.70717495973!2d72.74109999999999!3d21.1702401!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3be04e4d4b346e13%3A0x7f8c3b8c9c6b5b5b!2sSurat%2C%20Gujarat!5e0!3m2!1sen!2sin!4v1700000000000!5m2!1sen!2sin"
            width="100%"
            height="100%"
            style={{ border: 0 }}
            allowFullScreen=""
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
          <span className="pointer-events-none absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full border border-black/[0.06] bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-on-surface shadow-[0_12px_30px_rgba(0,35,22,0.12)] backdrop-blur">
            <span className="material-symbols-outlined text-[15px] text-primary">location_on</span>
            Surat, Gujarat, India
          </span>
        </div>
      </section>
    </div>
  );
}
