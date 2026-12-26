/**
 * HomeAdSlot
 *
 * Reserved Home Screen Ad Slot (16:9 landscape aspect ratio).
 * Renders nothing when there are no active ads (`ads.length === 0`).
 * When ads are provided, each ad is displayed in a 16:9 landscape container
 * (horizontal snap-scroll strip on mobile, responsive multi-column grid on desktop).
 *
 * Data source:
 * - Receives `homeAds` items loaded from `/app-config` (via `DashboardPage`).
 *
 * Expected ad item shape:
 * {
 *   id: string,
 *   imageUrl: string,
 *   title?: string,
 *   ctaLabel?: string,
 *   targetUrl?: string,
 * }
 */
import { optimizeImageUrl } from "../../lib/imageUrl";

export default function HomeAdSlot({ ads = [] }) {
  if (!Array.isArray(ads) || ads.length === 0) {
    return null;
  }

  return (
    <section aria-label="Sponsored" className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="h-4 w-1 rounded-full bg-primary shrink-0" />
          <h2 className="text-body-md font-bold text-on-surface sm:text-body-lg">
            Featured
          </h2>
        </div>
        <span className="rounded-full border border-outline-variant bg-surface-container-low px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
          Sponsored
        </span>
      </div>

      {/* Responsive strip: horizontal snap scroll on mobile, 2–4 column grid on larger screens */}
      <div className="flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 sm:overflow-visible">
        {ads.map((ad, index) => {
          const cardContent = (
            <div className="group relative w-72 shrink-0 snap-start overflow-hidden rounded-2xl border border-black/[0.06] bg-surface-container-low shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:w-full aspect-[16/9]">
              {ad.imageUrl && (
                <img
                  src={optimizeImageUrl(ad.imageUrl, { width: 720 })}
                  alt={ad.title || "Advertisement"}
                  width={720}
                  height={405}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  loading="lazy"
                  decoding="async"
                />
              )}
              <span className="absolute left-2.5 top-2.5 rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                Ad
              </span>
              {(ad.title || ad.ctaLabel) && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 text-white">
                  {ad.title && (
                    <p className="line-clamp-2 text-label-md font-bold leading-snug">
                      {ad.title}
                    </p>
                  )}
                  {ad.ctaLabel && (
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
                      {ad.ctaLabel}
                      <span className="material-symbols-outlined text-[13px]">arrow_forward</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          );

          // Wrap the card in an external anchor when `targetUrl` is configured; otherwise render static.
          const key = ad.id || ad._id || index;
          if (ad.targetUrl) {
            return (
              <a
                key={key}
                href={ad.targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="no-underline"
              >
                {cardContent}
              </a>
            );
          }

          return <div key={key}>{cardContent}</div>;
        })}
      </div>
    </section>
  );
}
