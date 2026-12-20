/**
 * @file AboutPage.js
 * @description Public marketing page introducing ResidentOne's story, mission,
 * vision, headline traction metrics, company timeline, and core values.
 *
 * Layout: centered glass hero panel, twin Mission/Vision cards over a gradient
 * scale banner, deep-emerald stats panel, connected journey timeline, values
 * cards with gradient icon tiles, and a light floating conversion panel.
 *
 * SEO & Schema:
 * - Renders `<SEO>` with canonical path `/about`, targeted marketing keywords,
 *   and an `AboutPage` JSON-LD schema (`aboutSchema`) for search indexing.
 *
 * State & User Flows:
 * - Purely static presentational page (no local state or API calls).
 * - Guides prospective committee members and residents to explore platform
 *   modules (`/features`) or start onboarding via registration (`/register`).
 */
import { Link } from "react-router-dom";
import SEO from "../../components/SEO";

// Core guiding principles rendered in the "Our Values" three-column card grid.
// `icon` values are Material Symbols names, matching icons used across the site.
const values = [
  { icon: "touch_app", title: "Intuitive Simplicity", desc: "We believe managing a society shouldn't require complex training. Every screen is intuitive, accessible, and delight to use." },
  { icon: "diversity_3", title: "Community First", desc: "Every tool is designed to eliminate neighborhood friction, build trust, and bring families together in harmonious living." },
  { icon: "security", title: "Bank-Grade Security", desc: "Role-based permissions, 256-bit encrypted visitor records, and strict data masking keep your community safe and private." },
];

// Chronological product milestones displayed in the "Our Journey" timeline.
const milestones = [
  { icon: "lightbulb", year: "2024", title: "The Vision", desc: "Frustrated by fragmented WhatsApp chats and manual billing books, we set out to build an all-in-one residential society OS." },
  { icon: "rocket_launch", year: "2025", title: "Pilot Launch", desc: "Rolled out core automated billing, gate security passes, and complaint tracking for residential societies." },
  { icon: "domain", year: "2026", title: "Full Platform", desc: "Expanded to amenity bookings, digital ballot polling, society expense ledgers, and multi-society administration." },
];

// Qualitative platform highlights rendered inside the dark emerald stats panel.
// (No adoption/revenue figures are shown — only product commitments already
// stated across the site, such as zero setup fees and all modules included.)
const stats = [
  { icon: "verified", value: "Zero Setup Fees", label: "No hidden charges" },
  { icon: "apps", value: "All Modules Included", label: "In every plan" },
  { icon: "payments", value: "Cashfree UPI", label: "Instant collection" },
  { icon: "support_agent", value: "Dedicated Support", label: "WhatsApp & phone" },
];

// Audiences named in the hero story, shown as glass chips under the headline.
const audiences = [
  { icon: "home", label: "Homeowners" },
  { icon: "key", label: "Tenants" },
  { icon: "groups", label: "Committee Managers" },
];

// JSON-LD structured data describing the About page for search engines.
const aboutSchema = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  name: "About ResidentOne",
  description: "Building modern software to simplify residential society management, accounting, security, and community living.",
  url: "https://residentone.app/about"
};

export default function AboutPage() {
  return (
    <main className="flex-grow bg-surface">
      <SEO
        title="About Us — Empowering Residential Communities"
        description="Learn about ResidentOne's mission to modernize housing societies through intuitive technology, transparent accounting, and secure community management."
        keywords={[
          "about residentone",
          "society management mission",
          "residential tech company",
          "apartment community software",
        ]}
        canonicalPath="/about"
        schema={aboutSchema}
      />

      {/* Hero panel: centered story headline inside a contained frosted panel */}
      <header className="relative overflow-hidden pt-28 pb-14 md:pt-36 md:pb-20">
        <div aria-hidden="true" className="pointer-events-none absolute -top-16 right-[12%] h-80 w-80 rounded-full bg-primary/[0.07] blur-[90px]" />
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-emerald-300/[0.12] blur-[100px]" />

        <div className="relative mx-auto max-w-container px-4 sm:px-margin-mobile md:px-margin-desktop">
          <div className="rounded-[28px] border border-black/[0.06] bg-white/70 px-5 py-12 text-center shadow-[0_24px_60px_rgba(0,35,22,0.08)] backdrop-blur-xl sm:px-10 md:py-16">
            <span className="inline-block py-1 px-3.5 rounded-full bg-primary-light text-primary text-xs font-bold mb-4 border border-primary/15 uppercase tracking-widest">
              Our Story
            </span>
            <h1 className="text-[34px] md:text-[46px] lg:text-[54px] leading-[1.08] tracking-tight font-bold text-on-surface max-w-3xl mx-auto mb-5 font-display">
              Elevating Residential Living <span className="text-gradient-emerald">Across India</span>
            </h1>
            <p className="text-body-md md:text-body-lg text-on-surface-variant max-w-2xl mx-auto leading-relaxed">
              ResidentOne was created to replace chaotic manual paperwork and fragmented messaging with an intelligent, high-trust digital platform built for homeowners, tenants, and committee managers.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
              {audiences.map((a) => (
                <span key={a.label} className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.07] bg-white px-3.5 py-1.5 text-xs font-semibold text-on-surface-variant shadow-2xs">
                  <span className="material-symbols-outlined text-[16px] text-primary">{a.icon}</span>
                  {a.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Mission & Vision: twin cards over a gradient scale banner */}
      <section className="py-14 md:py-20">
        <div className="max-w-container mx-auto px-4 sm:px-margin-mobile md:px-margin-desktop">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="flex flex-col rounded-[28px] border border-black/[0.06] bg-white p-8 shadow-[0_16px_40px_rgba(0,35,22,0.06)]">
              <span className="text-xs font-bold text-primary uppercase tracking-widest bg-primary-light px-3 py-1 rounded-full border border-primary/15 inline-block w-fit mb-5">
                Core Purpose
              </span>
              <div className="flex items-center gap-3.5 mb-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <span className="material-symbols-outlined text-[22px]">track_changes</span>
                </span>
                <h2 className="text-[24px] md:text-[28px] font-bold text-on-surface font-display">Our Mission</h2>
              </div>
              <p className="text-body-md text-on-surface-variant leading-relaxed">
                To empower residential societies with modern, transparent, and beautiful software that simplifies billing, guards the gate, and empowers committees to focus on community well-being.
              </p>
              <div className="mt-auto pt-7">
                <Link
                  to="/features"
                  className="ios-btn-primary group px-7 py-3 text-body-sm no-underline shadow-[0_4px_16px_rgba(0,105,72,0.25)]"
                >
                  <span>Explore Modules</span>
                  <span className="material-symbols-outlined text-[18px] transition-transform duration-200 group-hover:translate-x-1">arrow_forward</span>
                </Link>
              </div>
            </div>

            <div className="flex flex-col rounded-[28px] border border-black/[0.06] bg-white p-8 shadow-[0_16px_40px_rgba(0,35,22,0.06)]">
              <span className="text-xs font-bold uppercase tracking-widest text-on-surface-muted bg-surface-container px-3 py-1 rounded-full border border-black/[0.05] inline-block w-fit mb-5">
                Where We Head
              </span>
              <div className="flex items-center gap-3.5 mb-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <span className="material-symbols-outlined text-[22px]">visibility</span>
                </span>
                <h2 className="text-[24px] md:text-[28px] font-bold text-on-surface font-display">Our Vision</h2>
              </div>
              <p className="text-body-md text-on-surface-variant leading-relaxed">
                We envision every residential apartment running smoothly: 100% transparent balance sheets, zero gate security lapses, swift complaint resolution, and informed residents.
              </p>
            </div>
          </div>

          {/* Scale banner: adoption highlight on a deep-emerald gradient strip */}
          <div className="relative mt-6 flex flex-col items-center gap-5 overflow-hidden rounded-[24px] bg-gradient-to-r from-primary-deep to-primary px-7 py-7 text-center shadow-[0_20px_50px_rgba(0,35,22,0.16)] sm:flex-row sm:text-left md:px-9">
            <div aria-hidden="true" className="pointer-events-none absolute -top-20 right-[8%] h-48 w-48 rounded-full bg-emerald-400/20 blur-3xl" />
            <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-emerald-300">
              <span className="material-symbols-outlined text-[28px]">apartment</span>
            </span>
            <div className="relative">
              <h3 className="text-xl font-bold text-white font-display">Built to Scale With Every Community</h3>
              <p className="mt-1 text-body-sm leading-relaxed text-white/75">
                From luxury high-rises to cooperative housing colonies, ResidentOne scales with every community layout.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Stats panel: deep-emerald floating panel with qualitative platform highlights */}
      <section className="pb-14 md:pb-20">
        <div className="max-w-container mx-auto px-4 sm:px-margin-mobile md:px-margin-desktop">
          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-primary-deep via-[#043C29] to-primary-deep p-8 text-white shadow-[0_24px_60px_rgba(0,35,22,0.18)] md:p-12">
            <div aria-hidden="true" className="pointer-events-none absolute -top-24 right-[10%] h-64 w-64 rounded-full bg-emerald-400/15 blur-3xl" />
            <div className="relative grid grid-cols-2 gap-8 text-center divide-y md:grid-cols-4 md:divide-y-0 md:divide-x divide-white/10">
              {stats.map((s) => (
                <div key={s.label} className="flex flex-col items-center pt-4 transition-transform duration-200 hover:scale-105 md:pt-0">
                  <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-emerald-300">
                    <span className="material-symbols-outlined text-[22px]">{s.icon}</span>
                  </span>
                  <div className="font-display text-xl font-bold leading-snug md:text-2xl">{s.value}</div>
                  <div className="mt-1 text-xs uppercase tracking-widest text-emerald-200 font-semibold">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Journey timeline: connected nodes mapping the evolution from vision to full platform */}
      <section className="py-16 md:py-24 bg-white border-y border-black/[0.05]">
        <div className="max-w-container mx-auto px-4 sm:px-margin-mobile md:px-margin-desktop">
          <div className="max-w-2xl mb-12 md:mb-16">
            <span className="text-xs font-bold text-primary uppercase tracking-widest bg-primary-light px-3.5 py-1 rounded-full border border-primary/15 inline-block">
              Evolution
            </span>
            <h2 className="text-[28px] md:text-[38px] font-bold text-on-surface mt-3 tracking-tight font-display">
              Our Journey
            </h2>
          </div>

          <div className="relative grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-6">
            {/* Dashed timeline rail behind the milestone nodes */}
            <div aria-hidden="true" className="absolute left-[16%] right-[16%] top-8 hidden border-t-2 border-dashed border-primary/25 md:block" />
            {milestones.map((m) => (
              <div key={m.year} className="group flex flex-col items-center px-2 text-center">
                <span className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full border border-primary/20 bg-white text-primary shadow-[0_12px_30px_rgba(0,35,22,0.10)] transition-all duration-300 group-hover:bg-primary group-hover:text-white">
                  <span className="material-symbols-outlined text-[28px]">{m.icon}</span>
                </span>
                <span className="mt-5 inline-block rounded-full bg-primary-light px-3 py-1 text-xs font-bold text-primary font-display border border-primary/15">
                  {m.year}
                </span>
                <h3 className="mt-3 text-lg font-bold text-on-surface font-display group-hover:text-primary transition-colors">{m.title}</h3>
                <p className="mt-2 max-w-xs text-body-sm leading-relaxed text-on-surface-variant">{m.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Core Values: three gradient-icon cards presenting simplicity, community focus, and security */}
      <section className="py-16 md:py-24">
        <div className="max-w-container mx-auto px-4 sm:px-margin-mobile md:px-margin-desktop">
          <div className="text-center max-w-2xl mx-auto mb-12 md:mb-16">
            <span className="text-xs font-bold text-primary uppercase tracking-widest bg-primary-light px-3.5 py-1 rounded-full border border-primary/15 inline-block">
              Guiding Principles
            </span>
            <h2 className="text-[28px] md:text-[38px] font-bold text-on-surface mt-3 tracking-tight font-display">
              Our Values
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {values.map((v) => (
              <div
                key={v.title}
                className="group rounded-[28px] border border-black/[0.06] bg-white p-8 shadow-[0_16px_40px_rgba(0,35,22,0.06)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_rgba(0,35,22,0.10)]"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-deep to-primary text-white shadow-[0_8px_20px_rgba(0,105,72,0.30)] transition-transform duration-300 group-hover:scale-110">
                  <span className="material-symbols-outlined text-[24px]">{v.icon}</span>
                </span>
                <h3 className="mt-5 text-xl font-bold text-on-surface mb-2 font-display group-hover:text-primary transition-colors">{v.title}</h3>
                <p className="text-body-sm leading-relaxed text-on-surface-variant">{v.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final Conversion CTA: light floating panel directing visitors to free registration */}
      <section className="pb-20 md:pb-24">
        <div className="max-w-container mx-auto px-4 sm:px-margin-mobile md:px-margin-desktop">
          <div className="relative mx-auto max-w-4xl overflow-hidden rounded-[28px] border border-black/[0.06] bg-white px-6 py-12 text-center shadow-[0_20px_50px_rgba(0,35,22,0.08)] md:py-14 group">
            <div aria-hidden="true" className="pointer-events-none absolute -top-24 right-[8%] h-64 w-64 rounded-full bg-emerald-300/20 blur-3xl transition-transform duration-700 group-hover:scale-110" />
            <div className="relative mx-auto flex max-w-2xl flex-col items-center">
              <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-deep to-primary text-white shadow-[0_12px_30px_rgba(0,105,72,0.35)] transition-transform duration-300 group-hover:scale-110">
                <span className="material-symbols-outlined text-[28px]">apartment</span>
              </div>
              <h2 className="text-[26px] md:text-[34px] font-bold text-on-surface mb-3 font-display">
                Join Us in Building <span className="text-gradient-emerald">Better Communities</span>
              </h2>
              <p className="text-body-md text-on-surface-variant mb-8 max-w-xl leading-relaxed">
                Whether you're a society admin, treasurer, or resident, ResidentOne simplifies every interaction.
              </p>
              <Link
                to="/register"
                className="ios-btn-primary group px-8 py-3.5 text-body-sm no-underline shadow-[0_4px_16px_rgba(0,105,72,0.25)]"
              >
                <span>Get Started Free</span>
                <span className="material-symbols-outlined text-[18px] transition-transform duration-200 group-hover:translate-x-1">arrow_forward</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
