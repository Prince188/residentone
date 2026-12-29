/**
 * @file ContactPage.js
 * @description Public sales, support, and inquiry page allowing prospective
 * housing societies and existing residents to submit a contact request or reach
 * the team directly via WhatsApp, email, phone, or headquarters location.
 *
 * Layout: tinted editorial hero with the hand-drawn support illustration, a flat
 * bordered form beside a hairline list of direct contact rows, and a plain
 * bordered map card.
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
import { Link } from "react-router-dom";
import SEO from "../../components/SEO";
import api from "../../lib/api";
import { SupportIllustration } from "./Illustrations";
import {
  HandNote,
  ScribbleUnderline,
  Stamp,
  StickyNote,
} from "../../components/PencilNotes";

// Support/sales WhatsApp number in E.164 digits without the leading "+".
const WHATSAPP_NUMBER = "919106269655";

// JSON-LD structured data exposing ResidentOne's organization contact metadata.
const contactSchema = {
  "@context": "https://schema.org",
  "@type": "ContactPage",
  name: "Contact ResidentOne",
  description:
    "Reach out to the ResidentOne team for sales, support, inquiries, or custom society quotes.",
  url: "https://www.residentone.in/contact",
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
    <div className="bg-white">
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

      {/* Hero: headline and response promise beside the support illustration */}
      <header
        className="border-b border-black/[0.08]"
        style={{
          background:
            "radial-gradient(ellipse at 84% 24%, #e1eee4 0%, transparent 48%), #f4f6f5",
        }}
      >
        <div className="mx-auto grid max-w-container grid-cols-1 items-center gap-10 px-4 pb-12 pt-12 sm:px-6 md:px-8 md:pb-16 md:pt-16 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6">
            <p className="flex items-center gap-3 text-sm font-semibold text-primary">
              <span aria-hidden="true" className="h-px w-7 bg-primary" />
              Direct support &amp; sales
            </p>
            <h1 className="mt-5 font-display text-[40px] font-bold leading-[1.04] tracking-[-0.03em] text-on-surface sm:text-[50px] lg:text-[56px]">
              We'd love to{" "}
              <span className="text-primary">
                <ScribbleUnderline>hear from you</ScribbleUnderline>.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-[1.65] text-on-surface-variant">
              Have questions about onboarding your society, custom pricing, or platform features?
              Send us a message and <span className="marker-highlight">our team will respond promptly</span>.
            </p>

            {/* Response promise and phone line */}
            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-black/[0.08] pt-6 text-sm">
              <span className="inline-flex items-center gap-2 font-semibold text-on-surface">
                <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-primary">
                  timer
                </span>
                Under 4 hours average reply
              </span>
              <a
                href="tel:+919106269655"
                className="inline-flex items-center gap-2 font-semibold text-primary no-underline hover:underline"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                  call
                </span>
                +91 91062 69655
              </a>
            </div>
            <HandNote text="a human replies — usually the same day" className="mt-4 -rotate-1" />
          </div>

          <div className="lg:col-span-6">
            <SupportIllustration className="mx-auto h-auto w-full max-w-[540px]" />
          </div>
        </div>
      </header>

      {/* Main content: flat inquiry form beside hairline direct-contact rows */}
      <section className="mx-auto w-full max-w-container px-4 py-14 sm:px-6 md:px-8 md:py-20">
        <div className="grid grid-cols-1 items-start gap-12 md:grid-cols-12 lg:gap-14">
          {/* Contact form card */}
          <div className="rounded-md border border-black/[0.10] bg-white p-6 md:col-span-7 md:p-9 lg:col-span-8">
            {!submitted ? (
              <>
                <p className="flex items-center gap-3 text-sm font-semibold text-primary">
                  <span aria-hidden="true" className="h-px w-7 bg-primary" />
                  Send a message
                </p>
                <h2 className="mt-3 font-display text-[26px] font-bold tracking-[-0.02em] text-on-surface md:text-[30px]">
                  Tell us about your society.
                </h2>
                <HandNote text="two minutes, promise" className="mt-2 -rotate-1" />
                <p className="mt-2 text-body-sm text-on-surface-variant">
                  Fields marked with an asterisk are required. We reply on WhatsApp or email.
                </p>

                {error && (
                  <div className="mt-5 flex items-start gap-2.5 rounded border border-rose-200 bg-rose-50 px-4 py-3 text-body-sm text-rose-700">
                    <span aria-hidden="true" className="material-symbols-outlined mt-0.5 shrink-0 text-[18px]">
                      error
                    </span>
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="mt-7 space-y-5">
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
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
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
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
                        className="ios-input cursor-pointer appearance-none pr-10"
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
                        <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                          expand_more
                        </span>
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
                    className="group inline-flex cursor-pointer items-center justify-center gap-2 rounded bg-primary px-8 py-3.5 text-body-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span>{submitting ? "Sending..." : "Send Message"}</span>
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-[18px] transition-transform duration-150 group-hover:translate-x-0.5"
                    >
                      {submitting ? "hourglass_top" : "send"}
                    </span>
                  </button>
                </form>
              </>
            ) : (
              <div className="px-2 py-12 text-center sm:px-6">
                <span aria-hidden="true" className="material-symbols-outlined text-[38px] text-primary">
                  check_circle
                </span>
                <h2 className="mt-3 font-display text-2xl font-bold text-on-surface">
                  Message received.
                </h2>
                <p className="mx-auto mt-2 max-w-sm text-body-md leading-relaxed text-on-surface-variant">
                  Thank you for reaching out. Your message has been emailed to our team and a
                  ResidentOne specialist will connect with you shortly.
                </p>
                <div className="mt-6">
                  <Stamp text="Received ✓" />
                </div>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="ios-btn-secondary mt-6 px-6 py-2.5 text-body-sm"
                >
                  Send Another Message
                </button>
              </div>
            )}
          </div>

          {/* Direct contact rows */}
          <div className="md:col-span-5 lg:col-span-4">
            <p className="flex items-center gap-3 text-sm font-semibold text-primary">
              <span aria-hidden="true" className="h-px w-7 bg-primary" />
              Or reach us directly
            </p>

            <div className="mt-5 divide-y divide-black/[0.08] border-y border-black/[0.08]">
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                  "Hi ResidentOne team, I have an inquiry about our residential society."
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3.5 py-4 no-underline transition-colors hover:bg-primary-light/30"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-primary/20 bg-primary-light text-primary">
                  <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                    chat
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-on-surface-muted">
                    WhatsApp sales &amp; quote
                  </span>
                  <span className="mt-0.5 block text-sm font-semibold text-on-surface">
                    Chat on WhatsApp
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined ml-auto shrink-0 text-[18px] text-on-surface-muted transition-colors group-hover:text-primary"
                >
                  arrow_outward
                </span>
              </a>

              <div className="flex items-center gap-3.5 py-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-black/[0.08] bg-surface text-primary">
                  <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                    mail
                  </span>
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-on-surface-muted">
                    Email us
                  </p>
                  <a
                    href="mailto:support@residentone.in"
                    className="mt-0.5 block break-all text-sm font-semibold text-on-surface no-underline transition-colors hover:text-primary"
                  >
                    support@residentone.in
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-3.5 py-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-black/[0.08] bg-surface text-primary">
                  <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                    call
                  </span>
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-on-surface-muted">
                    Phone support
                  </p>
                  <a
                    href="tel:+919106269655"
                    className="mt-0.5 block text-sm font-semibold text-on-surface no-underline transition-colors hover:text-primary"
                  >
                    +91 91062 69655
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-3.5 py-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-black/[0.08] bg-surface text-primary">
                  <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                    location_on
                  </span>
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-on-surface-muted">
                    Headquarters
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-on-surface">Surat, Gujarat, India</p>
                </div>
              </div>
            </div>

            <StickyNote text="fastest way: WhatsApp — we live there" className="mt-6" />

            <p className="mt-6 border-l-2 border-primary/30 pl-4 text-xs leading-relaxed text-on-surface-variant">
              Prefer a quote first?{" "}
              <Link to="/pricing" className="font-semibold text-primary hover:underline">
                Get an instant quote
              </Link>{" "}
              for your society in one WhatsApp message.
            </p>
          </div>
        </div>
      </section>

      {/* Headquarters map: plain bordered frame with a flat caption */}
      <section className="mx-auto w-full max-w-container px-4 pb-20 sm:px-6 md:px-8">
        <div className="relative h-64 overflow-hidden rounded-md border border-black/[0.10] md:h-80">
          <iframe
            title="ResidentOne Office - Surat"
            src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d235013.70717495973!2d72.74109999999999!3d21.1702401!2m3!1f0!2f0!3f0!2m3!1i1024!2i768!4f13.1!3m3!1m2!1s0x3be04e4d4b346e13%3A0x7f8c3b8c9c6b5b5b!2sSurat%2C%20Gujarat!5e0!3m2!1sen!2sin!4v1700000000000!5m2!1sen!2sin"
            width="100%"
            height="100%"
            style={{ border: 0 }}
            allowFullScreen=""
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
          <span className="pointer-events-none absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded border border-black/[0.10] bg-white px-3 py-1.5 text-xs font-semibold text-on-surface">
            <span aria-hidden="true" className="material-symbols-outlined text-[15px] text-primary">
              location_on
            </span>
            Surat, Gujarat, India
          </span>
          <div className="pointer-events-none absolute right-4 top-4 hidden sm:block">
            <StickyNote text="yes, we're really in Surat" />
          </div>
        </div>
      </section>
    </div>
  );
}
