/**
 * @file TermsOfServicePage.js
 * @description Legal agreement page presenting ResidentOne's Terms of Service
 * and End User License Agreement for societies, administrators, residents, and
 * security guards operating in India.
 *
 * SEO & Schema:
 * - Renders `<SEO>` with canonical path `/terms` and terms/EULA keywords
 *   (no JSON-LD `schema` prop is passed on this page).
 *
 * Interactive State & User Flows:
 * - `activeSection` tracks which clause is highlighted in the sticky sidebar.
 * - Clicking a sidebar link triggers `scrollTo(id)` for smooth navigation
 *   offset below the fixed header, and a cross-link routes users to `/privacy`.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import SEO from "../../components/SEO";

// Ordered table-of-contents items rendered in the sticky sidebar navigation.
// Each `id` maps directly to a `<section id="...">` anchor in the main article.
const sections = [
  { id: "acceptance", label: "1. Acceptance of Terms" },
  { id: "accounts", label: "2. User Accounts & Society Roles" },
  { id: "visitor", label: "3. Gate Security & Visitors" },
  { id: "billing", label: "4. Maintenance Dues & Payments" },
  { id: "conduct", label: "5. Community Code of Conduct" },
  { id: "sponsored", label: "6. Sponsored Content & Links" },
  { id: "liability", label: "7. Limitation of Liability" },
  { id: "termination", label: "8. Account Termination & Move-out" },
  { id: "governing", label: "9. Governing Law & Dispute" },
];

export default function TermsOfServicePage() {
  const [activeSection, setActiveSection] = useState("acceptance");

  // Smoothly scroll to the chosen terms clause while applying a `-90px` offset
  // so the sticky top navigation bar does not cover the section header.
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
        title="Terms of Service & Resident Agreement"
        description="Official Terms of Service and End User License Agreement for ResidentOne residential community management platform."
        keywords={[
          "terms of service",
          "resident agreement",
          "society software terms",
          "ResidentOne EULA",
          "maintenance payment terms"
        ]}
        canonicalPath="/terms"
      />

      {/* Header Banner: dark hero displaying agreement badge, title, and jurisdiction metadata */}
      <header className="bg-[#002117] text-white">
        <div className="mx-auto max-w-container px-4 pb-14 pt-12 sm:px-6 md:px-8 md:pb-16 md:pt-16">
          <div className="mb-4 block text-[11px] font-bold uppercase tracking-[0.18em] text-[#8fd6b4]">
            Official Platform Agreement
          </div>
          <h1 className="mt-4 max-w-3xl font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] text-white md:text-5xl">
            Terms of Service
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-relaxed text-emerald-100/75 md:text-base">
            Please read these terms carefully before accessing or using ResidentOne web and mobile applications.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-white/10 pt-5 text-xs text-emerald-200/60">
            <span>Last Updated: December 2026</span>
            <span className="text-white/20">/</span>
            <span>Jurisdiction: India</span>
            <span className="text-white/20">/</span>
            <span>Applicable to: All Societies &amp; Residents</span>
          </div>
        </div>
      </header>

      {/* Main Content Layout: sticky section index (left) paired with numbered legal clauses (right) */}
      <div className="max-w-container mx-auto px-margin-mobile md:px-margin-desktop py-12 md:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">

          {/* Quick Navigation Sticky Sidebar */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 border border-black/[0.08] bg-white p-5">
              <h3 className="mb-4 text-[11px] font-bold uppercase tracking-[0.16em] text-on-surface-variant/70">
                Terms Navigation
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
                  <div className="text-xs font-semibold text-on-surface mb-1">Related Policy</div>
                  <p className="text-xs text-on-surface-variant mb-2">Review how your digital personal data is handled under DPDP 2023.</p>
                  <Link
                    to="/privacy"
                    className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                  >
                    View Privacy Policy &rarr;
                  </Link>
                </div>
              </div>
            </div>
          </aside>

          {/* Detailed Terms Content: 9 numbered clauses covering roles, gate security, billing, conduct, ads, liability, and law */}
          <article className="lg:col-span-8 space-y-6 text-sm leading-relaxed text-on-surface-variant md:text-base">

            {/* Section 1 */}
            <section id="acceptance" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  1
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  Acceptance of Terms
                </h2>
              </div>
              <p className="mb-4">
                These Terms of Service (&ldquo;Terms&rdquo;) constitute a legally binding agreement between you (&ldquo;User&rdquo;, &ldquo;Resident&rdquo;, or &ldquo;Society Administrator&rdquo;) and <strong>ResidentOne Technologies Pvt. Ltd.</strong> (&ldquo;ResidentOne&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;). ResidentOne is a product of <strong>Inoverse Technologies</strong>.
              </p>
              <p className="text-on-surface-variant mb-2">
                By registering an account, linking your flat unit, downloading the mobile app, or using any feature on ResidentOne, you agree to comply with and be bound by these Terms and our <strong>Privacy Policy</strong>.
              </p>
            </section>

            {/* Section 2 */}
            <section id="accounts" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  2
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  User Accounts &amp; Society Roles
                </h2>
              </div>
              <p className="mb-3">
                ResidentOne operates on a role-based architectural hierarchy. Your access privileges correspond to your verified affiliation with your residential society:
              </p>
              <ul className="list-disc pl-5 space-y-2 text-sm text-on-surface-variant">
                <li>
                  <strong>Society Administrators &amp; Managers:</strong> Authorized committee representatives responsible for verifying resident flats, approving house invite links, publishing circulars, and managing maintenance collections.
                </li>
                <li>
                  <strong>Residents (Owners &amp; Tenants):</strong> Verified occupants entitled to receive gate intercom alerts, pre-approve guests, pay maintenance dues, raise helpdesk complaints, and participate in community voting.
                </li>
                <li>
                  <strong>Security Guards:</strong> Stationed personnel authorized to operate the Gate Terminal interface to register walk-in visitors, take gate photos, and log vehicle check-ins.
                </li>
              </ul>
              <p className="text-xs text-on-surface-variant/70 mt-4">
                Users must keep account login credentials strictly confidential and immediately report unauthorized account activity.
              </p>
            </section>

            {/* Section 3 */}
            <section id="visitor" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  3
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  Gate Security &amp; Visitors Policy
                </h2>
              </div>
              <p className="mb-3">
                The Gate Terminal and Visitor Management features are provided to assist society security. By using these features:
              </p>
              <ul className="list-disc pl-5 space-y-2 text-sm text-on-surface-variant">
                <li>
                  Residents acknowledge that approving a visitor or delivery agent grants authorization to entry into the society premises.
                </li>
                <li>
                  Security guards must ensure visitor data (name, mobile number, vehicle plate) entered into the Gate Terminal is truthful and accurate to the best of their knowledge.
                </li>
                <li>
                  ResidentOne provides the verification technology but does not physically police entry or guarantee third-party conduct on society premises.
                </li>
              </ul>
            </section>

            {/* Section 4 */}
            <section id="billing" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  4
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  Maintenance Dues &amp; Payment Processing
                </h2>
              </div>
              <p className="mb-3">
                ResidentOne facilitates online payments through RBI-authorized payment aggregators (such as Cashfree) and enables administrators to record offline bank or cash payments:
              </p>
              <div className="space-y-3 text-sm text-on-surface-variant">
                <div className="border border-black/[0.08] bg-[#fbfcfb] p-3">
                  <strong>Settlement Destination:</strong> All maintenance fees, penalty charges, and event collections paid online settle directly into the registered bank account of your Housing Society / RWA.
                </div>
                <div className="border border-black/[0.08] bg-[#fbfcfb] p-3">
                  <strong>Receipt Issuance:</strong> Digital receipts generated by the system reflect the verified payment status. Offline records marked by admins are subject to the society&rsquo;s internal accounting checks.
                </div>
                <div className="border border-black/[0.08] bg-[#fbfcfb] p-3">
                  <strong>Refunds &amp; Disputes:</strong> Maintenance refund requests must be directed to your Society Management Committee, as funds reside in the society&rsquo;s official bank account.
                </div>
              </div>
            </section>

            {/* Section 5 */}
            <section id="conduct" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  5
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  Community Code of Conduct
                </h2>
              </div>
              <p className="mb-3">
                Residents and staff agree not to use the helpdesk, notices, polls, or chat rooms to:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-on-surface-variant">
                <li>Harass, abuse, defame, or threaten any fellow resident, guard, or committee member.</li>
                <li>Post defamatory, obscene, or racially discriminatory content.</li>
                <li>Spam or post unauthorized commercial advertisements in community channels.</li>
                <li>Attempt to reverse engineer, hack, or overload the application servers.</li>
              </ul>
            </section>

            {/* Section 6 */}
            <section id="sponsored" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  6
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  Sponsored Content &amp; Third-Party Links
                </h2>
              </div>
              <p className="text-sm text-on-surface-variant mb-3">
                ResidentOne may display clearly labeled &ldquo;Featured&rdquo;, &ldquo;Sponsored&rdquo;, or &ldquo;Ad&rdquo; cards in designated Home screen areas on the mobile app and web portal.
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-on-surface-variant">
                <li>Only platform-curated sponsored placements are permitted in designated ad slots; unauthorized commercial spamming by users in community channels remains strictly prohibited.</li>
                <li>Sponsored cards may link to external third-party websites or offers. ResidentOne does not endorse, warrant, or assume responsibility for third-party products, services, pricing, or external website practices.</li>
              </ul>
            </section>

            {/* Section 7 */}
            <section id="liability" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  7
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  Limitation of Liability
                </h2>
              </div>
              <p className="text-sm text-on-surface-variant mb-3">
                To the maximum extent permitted by applicable Indian laws:
              </p>
              <p className="text-sm text-on-surface-variant leading-relaxed mb-3">
                ResidentOne is a SaaS technology enabler and shall not be liable for any indirect, incidental, or consequential damages resulting from society management disputes, physical gate security breaches, power/internet outages at the guard house, or disputes between unit owners and tenants.
              </p>
            </section>

            {/* Section 8 */}
            <section id="termination" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  8
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  Account Termination &amp; Move-Out
                </h2>
              </div>
              <p className="text-sm text-on-surface-variant mb-3">
                When a resident relocates, sells their flat, or concludes their tenancy, they may request an account de-linking or deletion via the Profile Settings screen or by contacting society administration. Past financial transactions are preserved as part of the society&rsquo;s statutory audit ledger.
              </p>
            </section>

            {/* Section 9 */}
            <section id="governing" className="scroll-mt-28 border border-black/[0.08] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/15 bg-surface-container-low font-display text-lg font-bold text-primary">
                  9
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-on-surface md:text-2xl">
                  Governing Law &amp; Jurisdiction
                </h2>
              </div>
              <p className="text-sm text-on-surface-variant mb-4">
                These Terms are governed by and construed in accordance with the laws of the Republic of India. Any disputes arising out of these Terms shall be subject to the exclusive jurisdiction of the competent courts in Surat, Gujarat, India.
              </p>
              <div className="border border-black/[0.08] bg-[#fbfcfb] p-4 text-xs text-on-surface-variant">
                For questions regarding these Terms, contact our legal team at <a href="mailto:support@residentone.in" className="font-semibold text-primary underline underline-offset-2">support@residentone.in</a>.
              </div>
            </section>

          </article>

        </div>
      </div>
    </main>
  );
}
