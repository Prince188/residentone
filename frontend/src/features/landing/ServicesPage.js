/**
 * @file ServicesPage.js
 * @description Services catalog page summarizing ResidentOne's six operational
 * modules in a flat, hairline-ruled grid.
 *
 * SEO & Schema:
 * - Renders `<SEO>` with title and description metadata; `canonicalPath` currently
 *   points to `/features` rather than `/services`, and no JSON-LD `schema` prop is supplied.
 *
 * State & User Flows:
 * - Stateless marketing page ending with a registration call-to-action (`/register`).
 */
import { Link } from "react-router-dom";
import SEO from "../../components/SEO";
import { LedgerIllustration } from "./Illustrations";

// Six service categories displayed in a responsive 1/2/3-column grid.
const services = [
  {
    icon: "apartment",
    title: "Society architecture",
    desc: "Manage wings, floors, units, owners and tenants across one society or many.",
    features: ["Multi-society administration", "Wing & floor hierarchy", "Masked resident directory", "Role-based permissions"],
  },
  {
    icon: "payments",
    title: "Billing & collections",
    desc: "Recurring maintenance invoices, UPI collection via Cashfree and transparent expense ledgers.",
    features: ["Auto invoice generation", "Instant UPI & QR payments", "Real-time payment tracking", "Society expense audits"],
  },
  {
    icon: "support_agent",
    title: "Helpdesk & complaints",
    desc: "Residents file complaints with photos, staff get assigned, and status updates are visible to everyone.",
    features: ["Photo complaint filing", "Auto-assignment to staff", "SLA resolution tracking", "Resident feedback ratings"],
  },
  {
    icon: "shield_person",
    title: "Gate security & visitors",
    desc: "Visitor pre-approvals, leave-at-gate delivery logs, vehicle records and a guard console.",
    features: ["Digital QR entry passes", "Audible guard intercom", "Vehicle number registry", "Overstay gate alerts"],
  },
  {
    icon: "campaign",
    title: "Notices & document vault",
    desc: "Publish circulars to everyone or a single wing, and keep society documents in one secure place.",
    features: ["Committee notices", "Unit document safe", "Read-receipt indicators", "Auto-expiry dates"],
  },
  {
    icon: "pool",
    title: "Amenities & clubhouse",
    desc: "Booking slots for the clubhouse, pool and courts with deposits collected up front.",
    features: ["Clubhouse slot bookings", "Integrated deposit collection", "Live calendar view", "Guest access rules"],
  },
];

export default function ServicesPage() {
  return (
    <div className="bg-white">
      <SEO
        title="Comprehensive Society Management Services"
        description="Explore the full suite of ResidentOne services: maintenance billing, gate security, complaints, amenity bookings, and notices."
        canonicalPath="/features"
      />

      {/* Hero: left-aligned introduction beside the ledger illustration */}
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
              Our services
            </p>
            <h1 className="mt-5 font-display text-[38px] font-bold leading-[1.06] tracking-[-0.03em] text-on-surface sm:text-[48px] lg:text-[54px]">
              Everything your society needs, in one place.
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-[1.65] text-on-surface-variant">
              Billing, complaints, visitor gate security, notices and day-to-day operations for
              residential communities across India.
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
                to="/features"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface no-underline underline-offset-4 transition-colors hover:text-primary hover:underline"
              >
                <span>See all modules</span>
                <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">
                  arrow_outward
                </span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <LedgerIllustration className="mx-auto h-auto w-full max-w-[540px]" />
          </div>
        </div>
      </header>

      {/* Services grid: flat cells with hairline borders, no shadows */}
      <section className="border-b border-black/[0.08] bg-white py-16 md:py-24">
        <div className="mx-auto max-w-container px-4 sm:px-6 md:px-8">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {services.map((svc) => (
              <div
                key={svc.title}
                className="flex flex-col rounded-md border border-black/[0.08] bg-white p-6 transition-colors duration-150 hover:border-primary/30 sm:p-7"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[26px] text-primary">
                  {svc.icon}
                </span>
                <h3 className="mt-5 font-display text-xl font-bold tracking-[-0.01em] text-on-surface">
                  {svc.title}
                </h3>
                <p className="mt-2 text-body-sm leading-relaxed text-on-surface-variant">{svc.desc}</p>
                <ul className="mt-5 space-y-2 border-t border-black/[0.06] pt-5">
                  {svc.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-body-sm text-on-surface">
                      <span aria-hidden="true" className="material-symbols-outlined mt-px shrink-0 text-[16px] text-primary">
                        check
                      </span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA: flat deep-emerald band */}
      <section className="bg-primary-dark text-white">
        <div className="mx-auto grid max-w-container gap-8 px-4 py-16 sm:px-6 md:grid-cols-12 md:items-end md:px-8 md:py-20">
          <div className="md:col-span-7">
            <h2 className="max-w-2xl font-display text-[32px] font-bold leading-[1.06] tracking-[-0.03em] text-white md:text-[42px]">
              Start with your society. Add the rest as you go.
            </h2>
          </div>
          <div className="md:col-span-5">
            <p className="max-w-md text-[15px] leading-relaxed text-white/70">
              Every module is included from day one, with onboarding help when you need it.
            </p>
            <Link
              to="/register"
              className="mt-6 inline-flex items-center gap-2 rounded bg-white px-6 py-3.5 text-sm font-semibold text-primary-dark no-underline transition-colors hover:bg-emerald-50"
            >
              <span>Create your society</span>
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                arrow_forward
              </span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
