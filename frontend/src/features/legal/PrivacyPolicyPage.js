/**
 * @file PrivacyPolicyPage.js
 * @description Legal compliance page detailing ResidentOne's Privacy Policy and
 * data-handling practices aligned with India's Digital Personal Data Protection
 * Act, 2023 (DPDP Act 2023).
 *
 * SEO & Schema:
 * - Renders `<SEO>` with canonical path `/privacy` and DPDP/privacy keywords
 *   (no JSON-LD `schema` prop is passed on this page).
 *
 * Interactive State & User Flows:
 * - `activeSection` highlights the currently selected clause in the sticky left
 *   navigation sidebar.
 * - Clicking a sidebar item calls `scrollTo(id)`, updating `activeSection` and
 *   smoothly scrolling to that section with a fixed-header vertical offset.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import SEO from "../../components/SEO";

// Ordered table-of-contents metadata shared by the sticky sidebar navigation.
// Each `id` must match the corresponding `<section id="...">` in the article.
const sections = [
  { id: "overview", label: "1. Overview & DPDP Scope" },
  { id: "collection", label: "2. Data We Collect" },
  { id: "purpose", label: "3. Purpose of Processing" },
  { id: "retention", label: "4. Retention & Auto-Purge" },
  { id: "sharing", label: "5. Third-Party Processors" },
  { id: "security", label: "6. Security & Encryption" },
  { id: "rights", label: "7. Your DPDP 2023 Rights" },
  { id: "grievance", label: "8. Grievance Officer" },
];

export default function PrivacyPolicyPage() {
  const [activeSection, setActiveSection] = useState("overview");

  // Smoothly scroll to the target policy section while compensating for the
  // sticky top navbar height (`-90px`) so the heading isn't obscured.
  const scrollTo = (id) => {
    setActiveSection(id);
    const element = document.getElementById(id);
    if (element) {
      const yOffset = -90;
      const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  };

  return (
    <main className="min-h-screen flex-grow bg-white">
      <SEO
        title="Privacy Policy & DPDP Act 2023 Compliance"
        description="Official Privacy Policy and Data Protection declaration for ResidentOne. Compliant with the Digital Personal Data Protection Act, 2023 (DPDP Act)."
        keywords={[
          "privacy policy",
          "DPDP Act 2023",
          "ResidentOne data protection",
          "society privacy",
          "resident data security",
          "gate pass data policy"
        ]}
        canonicalPath="/privacy"
      />

      {/* Header Banner: dark hero with DPDP compliance pill, title, and version/date metadata */}
      <header className="bg-[#002117] text-white">
        <div className="mx-auto max-w-container px-4 pb-14 pt-12 sm:px-6 md:px-8 md:pb-16 md:pt-16">
          <div className="mb-4 block text-[11px] font-bold uppercase tracking-[0.18em] text-[#8fd6b4]">
            DPDP Act 2023 Aligned
          </div>
          <h1 className="mt-4 max-w-3xl font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] text-white md:text-5xl">
            Privacy Policy &amp; Data Protection
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-relaxed text-emerald-100/75 md:text-base">
            ResidentOne is dedicated to safeguarding the privacy and digital personal data of every resident, visitor, management committee member, and staff member.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-white/10 pt-5 text-xs text-emerald-200/60">
            <span>Last Updated: December 2026</span>
            <span className="text-white/20">/</span>
            <span>Applicable Law: DPDP Act 2023 (India)</span>
            <span className="text-white/20">/</span>
            <span>Version: 1.1.0</span>
          </div>
        </div>
      </header>

      {/* Main Content Layout: sticky section index (left) paired with numbered policy clauses (right) */}
      <div className="max-w-container mx-auto px-margin-mobile md:px-margin-desktop py-12 md:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          
          {/* Quick Navigation Sticky Sidebar */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 border border-black/[0.08] bg-white p-5">
              <h3 className="mb-4 text-[11px] font-bold uppercase tracking-[0.16em] text-on-surface-variant/70">
                Policy Navigation
              </h3>
              <nav className="flex flex-col space-y-1">
                {sections.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => scrollTo(s.id)}
                    className={`flex w-full items-center justify-between border-l-2 py-2 pl-3 pr-2 text-left text-sm transition-colors ${
                      activeSection === s.id
                        ? "border-primary bg-surface-container-low font-semibold text-primary"
                        : "border-transparent text-on-surface-variant hover:text-primary"
                    }`}
                  >
                    <span>{s.label}</span>
                    <span className="material-symbols-outlined text-[16px] opacity-40">chevron_right</span>
                  </button>
                ))}
              </nav>

              <div className="mt-8 pt-6 border-t border-black/[0.08]">
                <div className="border border-black/[0.08] bg-surface-container-low p-4">
                  <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-primary">
                    <span className="material-symbols-outlined text-[16px]">verified_user</span>
                    Data Protection Officer
                  </div>
                  <p className="text-xs text-on-surface-variant mb-2">Have questions about your data or wish to exercise your DPDP rights?</p>
                  <a
                    href="mailto:support@residentone.in"
                    className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                  >
                    support@residentone.in
                  </a>
                </div>
              </div>
            </div>
          </aside>

          {/* Detailed Policy Text: 8 structured clauses covering DPDP scope, retention, processors, rights, and grievance redressal */}
          <article className="lg:col-span-8 space-y-6 text-sm leading-relaxed text-on-surface-variant md:text-base">

            {/* Section 1 */}
            <section id="overview" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  1
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  Overview &amp; DPDP Scope
                </h2>
              </div>
              <p className="mb-4">
                This Privacy Policy outlines how <strong>ResidentOne</strong> (&ldquo;we&rdquo;, &ldquo;us&rdquo;, or &ldquo;our&rdquo;) collects, processes, stores, and protects digital personal data in compliance with India&rsquo;s <strong>Digital Personal Data Protection Act, 2023 (DPDP Act 2023)</strong> and Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules. ResidentOne is a product of <strong>Inoverse Technologies</strong>.
              </p>
              <div className="mb-4 border border-black/[0.08] bg-surface-container-low p-4">
                <h4 className="font-semibold text-on-surface text-sm mb-2">Dual Relationship Under Law:</h4>
                <ul className="list-disc pl-5 space-y-1 text-sm text-on-surface-variant">
                  <li>
                    <strong>Housing Society / RWA (Data Fiduciary):</strong> The Management Committee or Resident Welfare Association determines the membership rules, unit allocation, gate security rules, and maintenance schedules.
                  </li>
                  <li>
                    <strong>ResidentOne Platform (Data Processor &amp; Co-Fiduciary):</strong> ResidentOne provides the software infrastructure, databases, and digital applications to safely process records on behalf of the society.
                  </li>
                </ul>
              </div>
              <p className="text-xs text-on-surface-variant/70">
                By downloading, registering, or using the ResidentOne mobile application or web portal, you acknowledge having read and understood this policy.
              </p>
            </section>

            {/* Section 2 */}
            <section id="collection" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  2
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  Personal Data We Collect
                </h2>
              </div>
              <p className="mb-4">
                We strictly collect personal data necessary to operate gated community services, gate security, maintenance accounting, and emergency communications:
              </p>

              <div className="space-y-4">
                <div className="border border-black/[0.08] bg-[#fbfcfb] p-4">
                  <h4 className="font-semibold text-on-surface text-sm flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-[18px]">person</span>
                    A. Resident &amp; Unit Profiles
                  </h4>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Full name, primary mobile number, email address, password hash (encrypted), flat/house number, block/wing, ownership designation (Owner or Tenant), and optional family members registered with digital gate passes.
                  </p>
                </div>

                <div className="border border-black/[0.08] bg-[#fbfcfb] p-4">
                  <h4 className="font-semibold text-on-surface text-sm flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-[18px]">shield</span>
                    B. Gate Terminal &amp; Visitor Logs
                  </h4>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Visitor full name, visitor mobile number, vehicle registration number, purpose of visit (Guest, Delivery, Cab, Domestic Staff, Maintenance Technician), entry/exit timestamps, host unit label, and security guard camera photo snapshot taken at the gate terminal.
                  </p>
                </div>

                <div className="border border-black/[0.08] bg-[#fbfcfb] p-4">
                  <h4 className="font-semibold text-on-surface text-sm flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-[18px]">receipt_long</span>
                    C. Maintenance &amp; Society Dues
                  </h4>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Maintenance cycle invoice records, payment dates, transaction IDs generated by Cashfree, offline cash/bank payment remarks recorded by society administrators, and computer-generated payment receipts. <em>Note: ResidentOne never stores raw credit card numbers or UPI PINs.</em>
                  </p>
                </div>

                <div className="border border-black/[0.08] bg-[#fbfcfb] p-4">
                  <h4 className="font-semibold text-on-surface text-sm flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-[18px]">directions_car</span>
                    D. Vehicles &amp; Parking Data
                  </h4>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Vehicle classification (2-Wheeler / 4-Wheeler), license plate number, vehicle make/model, and assigned parking lot / RFID sticker identifiers.
                  </p>
                </div>

                <div className="border border-black/[0.08] bg-[#fbfcfb] p-4">
                  <h4 className="font-semibold text-on-surface text-sm flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-[18px]">support_agent</span>
                    E. Complaints &amp; Community Communications
                  </h4>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Helpdesk ticket titles, descriptions, uploaded evidence images, community survey votes, poll ballots, and notices published by the management committee.
                  </p>
                </div>
              </div>
            </section>

            {/* Section 3 */}
            <section id="purpose" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  3
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  Purpose of Processing &amp; Lawful Basis
                </h2>
              </div>
              <p className="mb-3">
                In accordance with <strong>Section 4 and Section 6 of the DPDP Act 2023</strong>, all data processing is conducted solely for specified, lawful, and explicit purposes:
              </p>
              <ul className="list-disc pl-5 space-y-2 text-sm text-on-surface-variant">
                <li>
                  <strong>Gate Security &amp; Intercom Alerts:</strong> Verifying visitor identities at the society gate and notifying residents via push notifications or intercom ringing before permitting entry.
                </li>
                <li>
                  <strong>Society Dues &amp; Accounting:</strong> Generating digital invoices, recording cash collections, processing online settlements, and issuing verified receipts for annual audits.
                </li>
                <li>
                  <strong>Emergency SOS Support:</strong> Dispatching real-time emergency alerts to on-duty security guards and family contacts with unit location coordinates.
                </li>
                <li>
                  <strong>Community Governance:</strong> Enabling transparent committee resolutions, society polls, notice distribution, and maintenance ticket tracking.
                </li>
              </ul>
              <div className="mt-5 space-y-3">
                <div className="border-l-2 border-primary bg-surface-container-low p-4 text-xs text-on-surface">
                  <strong>Zero Personal Data Sale Guarantee:</strong> We do <u>not</u> sell, lease, or share resident personal data, phone numbers, flat details, or vehicle information with advertisers, marketing brokers, or external data analytics firms.
                </div>
                <div className="border border-black/[0.08] bg-[#fbfcfb] p-4 text-xs text-on-surface-variant">
                  <strong>Privacy-First Sponsored Home Cards:</strong> The Home screen may display clearly labeled &ldquo;Featured&rdquo; / &ldquo;Sponsored&rdquo; / &ldquo;Ad&rdquo; cards curated by ResidentOne. These placements do not use or expose your personal resident profile to advertisers. If you tap an external ad link, you will be directed to a third-party website governed by that advertiser&rsquo;s own privacy policy.
                </div>
              </div>
            </section>

            {/* Section 4 */}
            <section id="retention" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  4
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  Data Retention &amp; Auto-Purging Policy
                </h2>
              </div>
              <p className="mb-4">
                Under the DPDP principle of <strong>Purpose Limitation and Storage Limitation</strong>, data is retained only for the duration required to fulfill its operational purpose or satisfy legal audit obligations:
              </p>
              <div className="overflow-x-auto">
                <table className="w-full border border-black/[0.10] text-left text-xs">
                  <thead className="bg-surface-container-low font-semibold uppercase text-on-surface">
                    <tr>
                      <th className="py-3 px-4">Data Type</th>
                      <th className="py-3 px-4">Retention Period</th>
                      <th className="py-3 px-4">Post-Retention Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.08] text-on-surface-variant">
                    <tr>
                      <td className="py-3 px-4 font-semibold text-on-surface">Gate Visitor Logs &amp; Photos</td>
                      <td className="py-3 px-4">90 Calendar Days</td>
                      <td className="py-3 px-4 text-primary font-medium">Automatically Purged / Erased</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-4 font-semibold text-on-surface">Maintenance Financial Receipts</td>
                      <td className="py-3 px-4">7 - 8 Years (Statutory Audit)</td>
                      <td className="py-3 px-4">Archived for Society Chartered Accountant Audit</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-4 font-semibold text-on-surface">Resident Profile &amp; Vehicles</td>
                      <td className="py-3 px-4">Duration of Society Residency</td>
                      <td className="py-3 px-4">De-linked upon Move-out; Erased on Request</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-4 font-semibold text-on-surface">Closed Complaints &amp; Helpdesk</td>
                      <td className="py-3 px-4">12 Months following Resolution</td>
                      <td className="py-3 px-4">Anonymized / Closed</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {/* Section 5 */}
            <section id="sharing" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  5
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  Third-Party Data Processors
                </h2>
              </div>
              <p className="mb-4">
                We engage verified enterprise technology partners who comply with rigorous data protection standards under binding data processing agreements:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-black/[0.08] bg-[#fbfcfb] p-4">
                  <h4 className="font-semibold text-on-surface text-sm">Payment Gateway (Cashfree)</h4>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Facilitates UPI, Netbanking, and Debit/Credit cards under RBI-approved PCI-DSS Level 1 compliance. ResidentOne never stores raw payment tokens.
                  </p>
                </div>
                <div className="border border-black/[0.08] bg-[#fbfcfb] p-4">
                  <h4 className="font-semibold text-on-surface text-sm">Cloud Infrastructure (AWS / GCP)</h4>
                  <p className="text-xs text-on-surface-variant mt-1">
                    All application servers, primary databases, and document vaults are hosted in high-security, ISO 27001 certified data center regions located in India.
                  </p>
                </div>
                <div className="border border-black/[0.08] bg-[#fbfcfb] p-4">
                  <h4 className="font-semibold text-on-surface text-sm">Push Notifications (Expo / FCM)</h4>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Used exclusively to deliver urgent visitor gate alerts, intercom rings, and official society circulars to user devices.
                  </p>
                </div>
                <div className="border border-black/[0.08] bg-[#fbfcfb] p-4">
                  <h4 className="font-semibold text-on-surface text-sm">Transactional SMS &amp; WhatsApp Gateways</h4>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Delivers time-sensitive OTP login codes and emergency broadcast circulars.
                  </p>
                </div>
              </div>
            </section>

            {/* Section 6 */}
            <section id="security" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  6
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  Security Safeguards &amp; Encryption
                </h2>
              </div>
              <p className="mb-4">
                We implement comprehensive organizational and technical security measures to prevent data breaches, unauthorized access, or accidental alterations:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="border border-black/[0.08] p-4 text-center">
                  <span className="material-symbols-outlined text-primary text-3xl mb-2">lock</span>
                  <h5 className="font-semibold text-on-surface text-xs mb-1">256-bit TLS Encryption</h5>
                  <p className="text-[11px] text-on-surface-variant">All data in transit is encrypted using bank-grade HTTPS/TLS protocols.</p>
                </div>
                <div className="border border-black/[0.08] p-4 text-center">
                  <span className="material-symbols-outlined text-primary text-3xl mb-2">key</span>
                  <h5 className="font-semibold text-on-surface text-xs mb-1">Salted Bcrypt Hashing</h5>
                  <p className="text-[11px] text-on-surface-variant">Passwords are cryptographically hashed; never stored in readable plain text.</p>
                </div>
                <div className="border border-black/[0.08] p-4 text-center">
                  <span className="material-symbols-outlined text-primary text-3xl mb-2">admin_panel_settings</span>
                  <h5 className="font-semibold text-on-surface text-xs mb-1">Strict Role-Based Access</h5>
                  <p className="text-[11px] text-on-surface-variant">Gate guards cannot view resident financials or private documents.</p>
                </div>
              </div>
            </section>

            {/* Section 7 */}
            <section id="rights" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  7
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  Your Rights Under the DPDP Act, 2023
                </h2>
              </div>
              <p className="mb-4">
                As a <strong>Data Principal</strong>, Indian privacy law affords you explicit rights regarding your digital personal data:
              </p>
              <div className="space-y-3">
                <div className="flex gap-3 items-start">
                  <span className="material-symbols-outlined mt-0.5 text-primary">check_circle</span>
                  <div>
                    <h5 className="font-semibold text-on-surface text-sm">Right to Access Information (Section 11)</h5>
                    <p className="text-xs text-on-surface-variant">You can view all personal details stored about you directly in the ResidentOne profile and download transaction receipts.</p>
                  </div>
                </div>
                <div className="flex gap-3 items-start">
                  <span className="material-symbols-outlined mt-0.5 text-primary">check_circle</span>
                  <div>
                    <h5 className="font-semibold text-on-surface text-sm">Right to Correction &amp; Updation (Section 12)</h5>
                    <p className="text-xs text-on-surface-variant">You may update inaccurate contact details, registered vehicles, or family members at any time via your profile settings.</p>
                  </div>
                </div>
                <div className="flex gap-3 items-start">
                  <span className="material-symbols-outlined mt-0.5 text-primary">check_circle</span>
                  <div>
                    <h5 className="font-semibold text-on-surface text-sm">Right to Erasure / Right to be Forgotten (Section 12)</h5>
                    <p className="text-xs text-on-surface-variant">Upon leaving or relocating from the housing society, you have the right to request deletion of your account and personal records.</p>
                  </div>
                </div>
                <div className="flex gap-3 items-start">
                  <span className="material-symbols-outlined mt-0.5 text-primary">check_circle</span>
                  <div>
                    <h5 className="font-semibold text-on-surface text-sm">Right of Grievance Redressal (Section 13)</h5>
                    <p className="text-xs text-on-surface-variant">You have the right to file grievances directly with our designated Grievance Officer and escalate to the Data Protection Board if unresolved.</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Section 8 */}
            <section id="grievance" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  8
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  Data Protection Grievance Officer
                </h2>
              </div>
              <p className="mb-4">
                In compliance with <strong>Section 13 of the DPDP Act 2023</strong> and the Information Technology Rules, the designated Grievance Redressal Officer for ResidentOne can be reached at:
              </p>

              <div className="bg-[#002117] p-6 text-white">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs md:text-sm">
                  <div>
                    <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8fd6b4]">Officer Name</span>
                    <p className="font-bold text-base">Grievance Redressal Officer</p>
                    <p className="text-emerald-100/70">ResidentOne Technologies Pvt. Ltd.</p>
                  </div>
                  <div>
                    <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8fd6b4]">Direct Privacy Helpline</span>
                    <a href="mailto:support@residentone.in" className="block font-semibold text-[#8fd6b4] underline hover:text-white">
                      support@residentone.in
                    </a>
                    <span className="text-[11px] text-emerald-100/60">Expected Response: Within 48-72 hours</span>
                  </div>
                </div>
                <div className="mt-4 border-t border-white/10 pt-4 text-[11px] text-emerald-200/60">
                  Corporate Office: ResidentOne Technologies, Surat, Gujarat, India.
                </div>
              </div>
            </section>

          </article>

        </div>
      </div>
    </main>
  );
}
