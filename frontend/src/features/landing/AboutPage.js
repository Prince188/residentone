/**
 * @file AboutPage.js
 * @description Public marketing page introducing ResidentOne's story, mission,
 * vision, headline commitments, company timeline, and core values.
 *
 * Layout: same editorial system as the landing page — tinted hero with the
 * hand-drawn society illustration, hairline mission/vision columns, a deep
 * emerald band for commitments, plain timeline and values columns, and a
 * full-width emerald closing band.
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
import CommunityIllustration from "./CommunityIllustration";
import {
  HandCircle,
  HandNote,
  ScribbleUnderline,
  StickyNote,
} from "../../components/PencilNotes";

// Core guiding principles rendered in the "Our Values" three-column grid.
// `icon` values are Material Symbols names, matching icons used across the site.
const values = [
  { icon: "touch_app", title: "Intuitive simplicity", desc: "We believe managing a society shouldn't require complex training. Every screen is intuitive, accessible, and a delight to use.", note: "no training manual needed" },
  { icon: "diversity_3", title: "Community first", desc: "Every tool is designed to eliminate neighborhood friction, build trust, and bring families together in harmonious living.", note: "fewer group-chat arguments" },
  { icon: "security", title: "Bank-grade security", desc: "Role-based permissions, 256-bit encrypted visitor records, and strict data masking keep your community safe and private.", note: "guards can't see your bills" },
];

// Chronological product milestones displayed in the "Our Journey" timeline.
const milestones = [
  { icon: "lightbulb", year: "2024", title: "The vision", desc: "Frustrated by fragmented WhatsApp chats and manual billing books, we set out to build an all-in-one residential society OS.", note: "where it started" },
  { icon: "rocket_launch", year: "2025", title: "Pilot launch", desc: "Rolled out core automated billing, gate security passes, and complaint tracking for residential societies.", note: "billing + gate came first" },
  { icon: "domain", year: "2026", title: "Full platform", desc: "Expanded to amenity bookings, digital ballot polling, society expense ledgers, and multi-society administration.", note: "amenities & ballots joined" },
];

// Qualitative platform commitments rendered inside the dark emerald band.
// (No adoption/revenue figures are shown — only product commitments already
// stated across the site, such as zero setup fees and all modules included.)
const stats = [
  { icon: "verified", value: "Zero setup fees", label: "No hidden charges" },
  { icon: "apps", value: "All modules included", label: "In every plan" },
  { icon: "payments", value: "Cashfree UPI", label: "Instant collection" },
  { icon: "support_agent", value: "Dedicated support", label: "WhatsApp & phone" },
];

// Audiences named in the hero story, shown as a plain inline row under the headline.
const audiences = [
  { icon: "home", label: "Homeowners" },
  { icon: "key", label: "Tenants" },
  { icon: "groups", label: "Committee managers" },
];

// JSON-LD structured data describing the About page for search engines.
const aboutSchema = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  name: "About ResidentOne",
  description: "Building modern software to simplify residential society management, accounting, security, and community living.",
  url: "https://residentone.app/about",
  parentOrganization: {
    "@type": "Organization",
    name: "Inoverse Technologies",
  },
};

export default function AboutPage() {
  return (
    <div className="bg-white">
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

      {/* Hero: story headline beside the hand-drawn society illustration */}
      <header
        className="border-b border-black/[0.08]"
        style={{
          background:
            "radial-gradient(ellipse at 84% 24%, #e1eee4 0%, transparent 48%), #f4f6f5",
        }}
      >
        <div className="mx-auto grid max-w-container grid-cols-1 items-center gap-10 px-4 pb-10 pt-12 sm:px-6 md:px-8 md:pt-16 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6">
            <p className="flex items-center gap-3 text-sm font-semibold text-primary">
              <span aria-hidden="true" className="h-px w-7 bg-primary" />
              Our story
            </p>
            <h1 className="mt-5 font-display text-[40px] font-bold leading-[1.04] tracking-[-0.03em] text-on-surface sm:text-[52px] lg:text-[58px]">
              Elevating residential living{" "}
              <span className="text-primary">
                <ScribbleUnderline>across India</ScribbleUnderline>.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-[1.65] text-on-surface-variant">
              ResidentOne was created to replace{" "}
              <span className="marker-highlight">chaotic manual paperwork</span> and fragmented
              messaging with an intelligent, high-trust digital platform built for homeowners,
              tenants, and committee managers.
            </p>

            {/* Team note, taped to the page like a notice-board card */}
            <figure className="relative mt-9 max-w-md -rotate-1 border border-black/[0.10] bg-[#fffdf6] p-5 pt-6 shadow-[0_8px_20px_rgba(0,35,22,0.08)]">
              <span
                aria-hidden="true"
                className="absolute -top-3 left-10 h-6 w-20 rotate-[-2deg] bg-[#e9dcb8]/80"
              />
              <blockquote className="hand-note text-[23px] leading-[1.25] text-on-surface">
                We started ResidentOne after one too many Sunday evenings lost to a spreadsheet
                and a paper register.
              </blockquote>
              <figcaption className="mt-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                — The ResidentOne team
              </figcaption>
            </figure>
          </div>

          <div className="flex justify-center lg:col-span-6">
            <CommunityIllustration />
          </div>
        </div>

        <div className="mx-auto max-w-container px-4 sm:px-6 md:px-8">
          <div className="flex flex-wrap items-center gap-x-9 gap-y-2 border-t border-black/[0.08] py-5 text-[13px] font-semibold text-on-surface-variant">
            {audiences.map((a) => (
              <span key={a.label} className="inline-flex items-center gap-2">
                <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-primary">
                  {a.icon}
                </span>
                {a.label}
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* Mission & Vision: two hairline-topped columns on white */}
      <section className="bg-white py-16 md:py-24">
        <div className="mx-auto grid max-w-container gap-10 px-4 sm:px-6 md:grid-cols-2 md:gap-16 md:px-8">
          <div className="flex flex-col border-t border-black/[0.14] pt-7">
            <div className="flex items-center justify-between text-xs font-semibold text-primary">
              <span>01 · Core purpose</span>
              <span aria-hidden="true" className="material-symbols-outlined text-[22px] text-on-surface-muted">
                track_changes
              </span>
            </div>
            <h2 className="mt-5 font-display text-[28px] font-bold tracking-[-0.02em] text-on-surface md:text-[34px]">
              Our mission
            </h2>
            <p className="mt-4 text-body-md leading-relaxed text-on-surface-variant">
              To empower residential societies with modern, transparent, and beautiful software that{" "}
              <span className="marker-highlight">simplifies billing, guards the gate</span>, and
              empowers committees to focus on community well-being.
            </p>
            <div className="mt-8">
              <Link
                to="/features"
                className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary no-underline underline-offset-4 hover:underline"
              >
                <span>Explore modules</span>
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[18px] transition-transform duration-150 group-hover:translate-x-0.5"
                >
                  arrow_forward
                </span>
              </Link>
            </div>
          </div>

          <div className="border-t border-black/[0.14] pt-7">
            <div className="flex items-center justify-between text-xs font-semibold text-primary">
              <span>02 · Where we head</span>
              <span aria-hidden="true" className="material-symbols-outlined text-[22px] text-on-surface-muted">
                visibility
              </span>
            </div>
            <h2 className="mt-5 font-display text-[28px] font-bold tracking-[-0.02em] text-on-surface md:text-[34px]">
              Our vision
            </h2>
            <p className="mt-4 text-body-md leading-relaxed text-on-surface-variant">
              We envision every residential apartment running smoothly: 100% transparent balance
              sheets, zero gate security lapses, swift complaint resolution, and informed residents.
            </p>
          </div>
        </div>

        {/* Our company: the parent behind ResidentOne */}
        <div className="mx-auto mt-16 grid max-w-container items-center gap-8 border-t border-black/[0.08] px-4 pt-12 sm:px-6 md:grid-cols-12 md:px-8">
          <div className="md:col-span-7">
            <p className="flex items-center gap-3 text-sm font-semibold text-primary">
              <span aria-hidden="true" className="h-px w-7 bg-primary" />
              Our company
            </p>
            <h2 className="mt-4 font-display text-[28px] font-bold tracking-[-0.02em] text-on-surface md:text-[34px]">
              Inoverse Technologies
            </h2>
            <p className="mt-4 max-w-xl text-body-md leading-relaxed text-on-surface-variant">
              ResidentOne is a product of Inoverse Technologies, designed to simplify society
              management for residential communities across India.
            </p>
          </div>
          <div className="flex items-center justify-center rounded-md border border-black/[0.10] bg-white px-8 py-8 md:col-span-5">
            <img
              src="/inoverse-logo.png"
              alt="Inoverse Technologies"
              width={220}
              height={64}
              loading="lazy"
              className="h-14 w-auto max-w-full object-contain md:h-16"
            />
          </div>
        </div>
      </section>

      {/* Scale band: full-width deep emerald strip with four commitments */}
      <section className="bg-primary-dark text-white">
        <div className="mx-auto max-w-container px-4 py-16 sm:px-6 md:px-8 md:py-20">
          <div className="grid gap-6 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <p className="flex items-center gap-3 text-sm font-semibold text-emerald-300">
                <span aria-hidden="true" className="h-px w-7 bg-emerald-300" />
                Built to scale
              </p>
              <h2 className="mt-4 max-w-2xl font-display text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-white md:text-[42px]">
                Built to scale with every community.
              </h2>
            </div>
            <p className="text-[15px] leading-relaxed text-white/70 md:col-span-5">
              From luxury high-rises to cooperative housing colonies, ResidentOne scales with every
              community layout.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-8 border-t border-white/15 pt-8 md:grid-cols-4 md:gap-x-0">
            {stats.map((s, i) => (
              <div key={s.label} className={i === 0 ? "md:pr-6" : "md:border-l md:border-white/15 md:px-6"}>
                <span aria-hidden="true" className="material-symbols-outlined text-[24px] text-emerald-300">
                  {s.icon}
                </span>
                <div className="mt-3 font-display text-[20px] font-bold leading-snug md:text-[23px]">
                  {i === 0 ? <HandCircle>{s.value}</HandCircle> : s.value}
                </div>
                <div className="mt-1 text-xs font-medium text-emerald-200/75">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Journey: three hairline-topped milestone columns */}
      <section className="border-b border-black/[0.08] bg-white py-16 md:py-24">
        <div className="mx-auto max-w-container px-4 sm:px-6 md:px-8">
          <div className="grid gap-6 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <p className="flex items-center gap-3 text-sm font-semibold text-primary">
                <span aria-hidden="true" className="h-px w-7 bg-primary" />
                Evolution
              </p>
              <h2 className="mt-4 font-display text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-on-surface md:text-[42px]">
                Our journey so far.
              </h2>
            </div>
            <p className="text-body-md leading-relaxed text-on-surface-variant md:col-span-5">
              Three years of listening to committees, guards and residents — and turning each
              frustration into a shipped feature.
            </p>
          </div>

          <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
            {milestones.map((m) => (
              <div key={m.year} className="border-t border-black/[0.14] pt-6">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-primary">{m.year}</span>
                  <span aria-hidden="true" className="material-symbols-outlined text-[22px] text-on-surface-muted">
                    {m.icon}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-xl font-bold tracking-[-0.01em] text-on-surface">
                  {m.title}
                </h3>
                <p className="mt-2 text-body-sm leading-relaxed text-on-surface-variant">{m.desc}</p>
                <HandNote text={m.note} className="mt-4 -rotate-1" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Core values: three hairline-topped columns on the soft surface band */}
      <section className="border-b border-black/[0.08] bg-surface py-16 md:py-24">
        <div className="mx-auto max-w-container px-4 sm:px-6 md:px-8">
          <div className="grid gap-6 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <p className="flex items-center gap-3 text-sm font-semibold text-primary">
                <span aria-hidden="true" className="h-px w-7 bg-primary" />
                Guiding principles
              </p>
              <h2 className="mt-4 font-display text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-on-surface md:text-[42px]">
                What we build on.
              </h2>
            </div>
            <p className="text-body-md leading-relaxed text-on-surface-variant md:col-span-5">
              Three rules shape every screen we ship — and every trade-off we make when a feature
              could go either way.
            </p>
          </div>

          <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
            {values.map((v, i) => (
              <div key={v.title} className="border-t border-black/[0.14] pt-6">
                <div className="flex items-center justify-between text-xs font-semibold text-primary">
                  <span>{`0${i + 1}`}</span>
                  <span aria-hidden="true" className="material-symbols-outlined text-[22px] text-on-surface-muted">
                    {v.icon}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-xl font-bold tracking-[-0.01em] text-on-surface">
                  {v.title}
                </h3>
                <p className="mt-2 text-body-sm leading-relaxed text-on-surface-variant">{v.desc}</p>
                <StickyNote text={v.note} className="mt-5 max-w-[230px]" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA: full-width deep-emerald band */}
      <section className="bg-primary-dark text-white">
        <div className="mx-auto grid max-w-container gap-10 px-4 py-16 sm:px-6 md:grid-cols-12 md:items-end md:px-8 md:py-20">
          <div className="md:col-span-7">
            <p className="flex items-center gap-3 text-sm font-semibold text-emerald-300">
              <span aria-hidden="true" className="h-px w-7 bg-emerald-300" />
              Join us
            </p>
            <h2 className="mt-5 max-w-2xl font-display text-[32px] font-bold leading-[1.06] tracking-[-0.03em] text-white md:text-[44px]">
              Join us in building <HandCircle>better communities</HandCircle>.
            </h2>
          </div>
          <div className="md:col-span-5">
            <p className="max-w-md text-[15px] leading-relaxed text-white/70">
              Whether you're a society admin, treasurer, or resident, ResidentOne simplifies every
              interaction.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link
                to="/register"
                className="group inline-flex items-center gap-2 rounded bg-white px-6 py-3.5 text-sm font-semibold text-primary-dark no-underline transition-colors hover:bg-emerald-50"
              >
                <span>Get started free</span>
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[18px] transition-transform duration-150 group-hover:translate-x-0.5"
                >
                  arrow_forward
                </span>
              </Link>
              <Link
                to="/features"
                className="text-sm font-semibold text-white underline decoration-white/35 underline-offset-4 transition-colors hover:decoration-white"
              >
                Explore modules
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
