/**
 * "Get it on Google Play" badge linking to ResidentOne's live Play Store listing.
 *
 * Variants:
 * - `dark` (default): dark surface for light backgrounds (hero, mobile menu).
 * - `light`: white surface for dark backgrounds (footer panel).
 *
 * Props:
 * - `variant` (`"dark" | "light"`): color scheme.
 * - `className` (string): extra classes, e.g. `w-full justify-center` for full-width use.
 */
export default function PlayStoreButton({ variant = "dark", className = "" }) {
  const isLight = variant === "light";

  return (
    <a
      href="https://play.google.com/store/apps/details?id=com.residentone.app&pcampaignid=web_share"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Get ResidentOne on Google Play"
      className={`inline-flex items-center gap-2.5 rounded px-4 py-2 no-underline transition-colors duration-150 active:translate-y-px ${
        isLight
          ? "border border-white/25 bg-white text-primary-deep hover:bg-emerald-50"
          : "border border-black/10 bg-slate-900 text-white hover:bg-slate-800"
      } ${className}`}
    >
      <span
        className={`material-symbols-outlined text-[26px] leading-none ${isLight ? "text-primary" : "text-emerald-400"}`}
        style={{ fontVariationSettings: "'FILL' 1" }}
        aria-hidden="true"
      >
        play_arrow
      </span>
      <span className="flex flex-col leading-none">
        <span className={`text-[8px] font-bold uppercase tracking-[0.14em] ${isLight ? "text-primary-deep/60" : "text-white/60"}`}>
          Get it on
        </span>
        <span className="mt-0.5 text-[15px] font-bold leading-none">Google Play</span>
      </span>
    </a>
  );
}
