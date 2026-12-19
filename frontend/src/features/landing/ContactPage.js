/**
 * @file ContactPage.js
 * @description Public sales, support, and inquiry page allowing prospective
 * housing societies and existing residents to submit a contact request or reach
 * the team directly via WhatsApp, email, phone, or headquarters location.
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

      {/* Hero Section: introduces direct support and sales inquiry channels */}
      <section className="w-full pt-28 pb-14 md:pt-36 md:pb-20 px-4 sm:px-margin-mobile md:px-margin-desktop text-center bg-gradient-to-b from-[#E8FDF2]/40 via-surface to-surface">
        <div className="max-w-[800px] mx-auto">
          <span className="text-xs font-bold text-primary uppercase tracking-widest bg-primary-light px-3.5 py-1 rounded-full border border-primary/15 inline-block mb-3">
            Direct Support &amp; Sales
          </span>
          <h1 className="text-[34px] md:text-[46px] lg:text-[54px] leading-[1.08] tracking-tight font-bold text-on-surface mb-4 font-display">
            We'd Love to Hear From You
          </h1>
          <p className="text-body-md md:text-body-lg text-on-surface-variant max-w-xl mx-auto leading-relaxed">
            Have questions about onboarding your society, custom pricing, or platform features? Send us a message and our team will respond promptly.
          </p>
        </div>
      </section>

      {/* Main Content Grid: pairs the interactive contact form (left) with quick-contact cards (right) */}
      <section className="max-w-container mx-auto px-4 sm:px-margin-mobile md:px-margin-desktop pb-20 w-full">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Contact Form Card: toggles between the editable inquiry form and the post-submit confirmation view */}
          <div className="md:col-span-7 lg:col-span-8 ios-card p-6 md:p-10">
            {!submitted ? (
              <>
                <h2 className="text-2xl font-bold text-on-surface mb-6 font-display">
                  Send us a message
                </h2>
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
                      <label className="text-xs font-semibold text-on-surface-variant" htmlFor="fullName">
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
                      <label className="text-xs font-semibold text-on-surface-variant" htmlFor="emailAddress">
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
                      <label className="text-xs font-semibold text-on-surface-variant" htmlFor="phoneNumber">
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
                      <label className="text-xs font-semibold text-on-surface-variant" htmlFor="societyName">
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
                    <label className="text-xs font-semibold text-on-surface-variant" htmlFor="subject">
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
                    <label className="text-xs font-semibold text-on-surface-variant" htmlFor="message">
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
                    className="ios-btn-primary px-8 py-3.5 text-body-sm shadow-[0_4px_16px_rgba(0,105,72,0.25)] disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <span>{submitting ? "Sending..." : "Send Message"}</span>
                    <span className="material-symbols-outlined text-[18px]">
                      {submitting ? "hourglass_top" : "send"}
                    </span>
                  </button>
                </form>
              </>
            ) : (
              <div className="text-center py-14 px-6">
                <div className="w-16 h-16 rounded-3xl bg-primary-light text-primary flex items-center justify-center mx-auto mb-4 shadow-xs">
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

          {/* Direct Contact Cards: WhatsApp deep link, email, phone, HQ address, and SLA response badge */}
          <div className="md:col-span-5 lg:col-span-4 flex flex-col gap-4">
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                "Hi ResidentOne team, I have an inquiry about our residential society."
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="ios-card p-5 flex items-center gap-4 border border-emerald-500/25 hover:border-emerald-600/40 transition-colors no-underline"
            >
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 shadow-xs">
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
            </a>

            <div className="ios-card p-5 flex items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-primary-light text-primary flex items-center justify-center shrink-0 shadow-xs">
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

            <div className="ios-card p-5 flex items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-primary-light text-primary flex items-center justify-center shrink-0 shadow-xs">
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

            <div className="ios-card p-5 flex items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-primary-light text-primary flex items-center justify-center shrink-0 shadow-xs">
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

            <div className="ios-card p-5 bg-gradient-to-br from-[#004730] to-[#006948] text-white flex items-center gap-4 shadow-md">
              <div className="w-11 h-11 rounded-2xl bg-white/15 text-white flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">timer</span>
              </div>
              <div>
                <h3 className="text-xs uppercase tracking-wider opacity-80 font-bold">
                  Response Time
                </h3>
                <p className="text-body-sm font-semibold mt-0.5">Average reply in under 4 hours</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Headquarters Map Embed: lazy-loaded Google Maps iframe centered on Surat, Gujarat */}
      <section className="w-full h-64 md:h-80 border-t border-black/[0.06] overflow-hidden">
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
      </section>
    </div>
  );
}
